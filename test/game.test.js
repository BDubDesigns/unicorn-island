// Runs the whole page in jsdom with real Three.js r128 maths and a fake WebGL renderer.
const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('assert');
const file=process.argv[2],ex=require('./extract');
const html=fs.readFileSync(file,'utf8').replace(/<script[\s\S]*?<\/script>/g,'');
const dom=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,THREE=require('three');
let renders=0;
THREE.WebGLRenderer=class{constructor(){this.shadowMap={};}setPixelRatio(){}setSize(){}render(s,c){renders++;s.updateMatrixWorld();}};
w.THREE=THREE;w.matchMedia=()=>({matches:false});
let cb=null,now=0;w.requestAnimationFrame=f=>{cb=f;};
const errs=[];w.addEventListener('error',e=>errs.push(e.message));
w.eval(ex(file,'logic'));w.eval(ex(file,'main'));
const ui=w.__ui,A=ui.actor,L=ui.L,C=L.C;
const frame=(n=1)=>{for(let i=0;i<n;i++){now+=16;const f=cb;cb=null;f(now);}};
const key=(k,down)=>w.dispatchEvent(new w.KeyboardEvent(down?'keydown':'keyup',{key:k}));
const tap=()=>{key(' ',true);key(' ',false);};
const G=()=>ui.islands[A.isl].g;
frame(2);
// steer with WASD toward a point, straight line
function steer(x,z,stop,max=400){
  for(let i=0;i<max;i++){const dx=x-A.pos.x,dz=z-A.pos.z;if(Math.hypot(dx,dz)<stop)break;
    key('d',dx>0.12);key('a',dx<-0.12);key('s',dz>0.12);key('w',dz<-0.12);frame();}
  ['d','a','s','w'].forEach(k=>key(k,false));frame();
  return Math.hypot(x-A.pos.x,z-A.pos.z);
}
// walk tile by tile along the grid path, then up to the goal
function goTo(c,r,stop=0.3){
  const g=G(),from=L.cellAt(g,A.pos.x,A.pos.z),p=L.path(g,from,{c,r});
  assert(p,'path to '+c+','+r);
  for(const k of p.slice(1)){const q=L.center(g,k.c,k.r);steer(q.x,q.z,0.25);}
  return p;
}
const approach=h=>{goTo(h.cell.c,h.cell.r);steer(h.x,h.z,1.2,60);};
const dist=h=>Math.hypot(h.x-A.pos.x,h.z-A.pos.z);
function nearestOf(list){return list.filter(h=>h.isl===A.isl&&(h.kind==='tree'?h.s.state==='up':h.cell&&h.s.left>0)).sort((a,b)=>dist(a)-dist(b))[0];}
function swingAt(h,nice,done){
  tap();
  for(let k=0;k<400&&!done();k++){
    frame();
    if(nice&&ui.swing.on&&!ui.swing.perfect&&ui.swing.t>C.IMPACT-0.06&&ui.swing.t<C.IMPACT) tap();
    if(!nice&&ui.swing.on&&ui.swing.t>C.IMPACT+0.1&&!ui.swing.queued) tap();
  }
}
const sweep=()=>{frame(60);for(let n=0;n<30;n++){const d=ui.drops.find(d=>d.alive&&d.isl===A.isl);if(!d)break;const k=L.cellAt(G(),d.x,d.z);if(!L.isSolid(G(),k.c,k.r))goTo(k.c,k.r);steer(d.x,d.z,0.3,300);frame(30);}};

// 0) start on the home grid, on the start tile, nothing overlapping
const g0=G(),s0=g0.marks['@'][0],st=L.cellAt(g0,A.pos.x,A.pos.z);
assert(st.c===s0.c&&st.r===s0.r,'starts on the @ tile');assert(L.canStand(g0,A.pos.x,A.pos.z),'start is standable');
assert(ui.trees.every(t=>{const k=L.cellAt(ui.islands[t.isl].g,t.x,t.z);return k.c===t.cell.c&&k.r===t.cell.r&&L.isSolid(ui.islands[t.isl].g,k.c,k.r);}),'every tree sits on its tile centre, tile blocked');
// 1) walking into a tree is blocked by the grid
let t=nearestOf(ui.trees);goTo(t.cell.c,t.cell.r);
for(let i=0;i<40;i++){const dx=t.x-A.pos.x,dz=t.z-A.pos.z;key('d',dx>0);key('a',dx<0);key('s',dz>0);key('w',dz<0);frame();}
['d','a','s','w'].forEach(k=>key(k,false));frame();
assert(dist(t)>=C.TILE/2-C.INSET+C.BODY-0.01,'cannot walk into a tree ('+dist(t).toFixed(2)+')');
assert(dist(t)<C.REACH,'close enough to chop');
assert.strictEqual(ui.target&&ui.target.kind,'tree','button targets the tree');
// 2) chop with good timing: the cue shows on the tree, then three nice hits
tap();frame(5);const cue=w.document.getElementById('cue');assert(cue.classList.contains('on'),'timing cue shows during the swing');
for(let i=0;i<12;i++)frame();
// finish this first swing plainly, then chop nicely
for(let k=0;k<60&&ui.swing.on;k++)frame();
swingAt(t,true,()=>t.s.state!=='up');
assert(t.s.state!=='up','tree fell');assert(t.s.bonus>=2,'nice hits give bonus ('+t.s.bonus+')');
frame(250);sweep();
const woodGot=ui.inv.wood;console.log('wood after chop',woodGot,'bonus',t.s.bonus);
assert.strictEqual(woodGot,C.LOGS+t.s.bonus,'all logs collected');
// 3) mine a home rock to empty, then a new day refills it
let rk=nearestOf(ui.rocks.filter(r=>r.isl===0));approach(rk);
assert(dist(rk)<C.REACH,"near rock "+dist(rk).toFixed(2)+" "+JSON.stringify(rk.cell)+" at "+JSON.stringify(L.cellAt(G(),A.pos.x,A.pos.z)));frame(2);assert.strictEqual(ui.target.kind,'rock','button targets the rock');
swingAt(rk,false,()=>rk.s.left===0);
assert.strictEqual(rk.s.left,0,'rock spent');frame(120);sweep();
assert.strictEqual(ui.inv.stone,C.ROCK_HITS,'one stone per plain hit ('+ui.inv.stone+')');
frame(5);assert(!ui.target||ui.target.h!==rk,'spent rock is not a target');
ui.clock.t=C.DAY-0.01;frame(2);assert.strictEqual(ui.clock.day,2,'day 2');assert.strictEqual(rk.s.left,rk.s.max,'home rock refilled');
// 4) sail far away: off screen, open sea, then in to Pebble Rock
const I=ui.islands[0];goTo(I.dockCell.c,I.dockCell.r);steer(I.dockEnd.x,I.dockEnd.z,0.3);
frame(2);assert.strictEqual(ui.target&&ui.target.kind,'boat','anchor at the dock end');
tap();frame(40);assert.strictEqual(A.mode,'sail','boarded');
const phases=new Set();let maxFar=0;
for(let i=0;i<1200&&A.mode!=='walk';i++){frame();const v=ui.voyage;if(v){phases.add(v.phase);if(v.phase==='out')maxFar=Math.max(maxFar,Math.hypot(ui.boat.g.position.x-I.moor.x,ui.boat.g.position.z-I.moor.z));}}
assert.deepStrictEqual([...phases],['out','sea','in'],'out, sea, in');assert(maxFar>40,'boat sailed well away from home before the cut ('+maxFar.toFixed(0)+')');
assert.strictEqual(A.isl,1,'arrived on Pebble Rock');assert.strictEqual(A.mode,'walk');
const P2=ui.islands[1];assert(Math.hypot(P2.x-I.x,P2.z-I.z)>300,'Pebble Rock is far away');
assert(L.canStand(G(),A.pos.x,A.pos.z),'standing on the Pebble dock');
// 5) Pebble Rock has today's rocks, two pink; mine a pink one for crystal
const pr=ui.rocks.filter(r=>r.isl===1&&r.cell);assert.strictEqual(pr.length,C.PEBBLE_ROCKS);assert.strictEqual(pr.filter(r=>r.s.kind==='crystal').length,C.PEBBLE_PINK);
const pink=pr.filter(r=>r.s.kind==='crystal').sort((a,b)=>dist(a)-dist(b))[0];
approach(pink);assert(dist(pink)<C.REACH,"near pink rock");
swingAt(pink,false,()=>pink.s.left===0);frame(120);sweep();
assert.strictEqual(ui.inv.crystal,C.CRYSTAL_HITS,'crystal collected');
assert(!w.document.getElementById('crysp').classList.contains('hide'),'crystal pill shows');
// 6) a new day while on Pebble waits; layout changes once you leave
const before=pr.map(r=>r.cell.c+','+r.cell.r).join(' ');
ui.clock.t=C.DAY-0.01;frame(2);assert.strictEqual(ui.clock.day,3);
assert.strictEqual(ui.rocks.filter(r=>r.isl===1&&r.cell).map(r=>r.cell.c+','+r.cell.r).join(' '),before,'rocks stay put while you are here');
goTo(P2.dockCell.c,P2.dockCell.r);steer(P2.dockEnd.x,P2.dockEnd.z,0.3);frame(2);tap();
for(let i=0;i<1300&&!(A.isl===0&&A.mode==='walk');i++)frame();
assert.strictEqual(A.isl,0,'back home');
const after=ui.rocks.filter(r=>r.isl===1&&r.cell);assert.strictEqual(after.length,C.PEBBLE_ROCKS);
assert.notStrictEqual(after.map(r=>r.cell.c+','+r.cell.r).join(' '),before,'new rock spots for the new day');
assert(after.every(r=>r.s.left===r.s.max),'new rocks are full');
// 7) the joystick still walks
const ev=(type,x,y,id=1)=>{const e=new w.Event(type,{bubbles:true});Object.assign(e,{clientX:x,clientY:y,pointerId:id,pointerType:'touch'});w.document.getElementById('c').dispatchEvent(e);};
goTo(s0.c,s0.r);const p0=A.pos.clone();ev('pointerdown',100,500);ev('pointermove',100,560);frame(20);ev('pointerup',100,560);
console.log('joystick moved z by',(A.pos.z-p0.z).toFixed(2));assert(A.pos.z-p0.z>1);
assert.deepStrictEqual(errs,[]);console.log('renders',renders,'errors',errs.length,'inv',JSON.stringify(ui.inv),'ALL OK');

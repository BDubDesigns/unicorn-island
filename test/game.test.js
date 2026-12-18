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
// hold the rhythm: tap once per swing, counting the hits it takes
function swingAt(h,done){
  let impacts=0,was=false;tap();
  for(let k=0;k<400&&!done();k++){
    frame();
    if(ui.swing.hit&&!was)impacts++;was=ui.swing.on&&ui.swing.hit;
    if(ui.swing.on&&ui.swing.t>C.IMPACT+0.1&&!ui.swing.queued) tap();
    if(!ui.swing.on&&!done()) tap();
  }
  return impacts;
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
// 2) chop: no timing cue any more, three plain hits fell a tree
assert(!w.document.getElementById('cue'),'timing cue is gone');
let hits=swingAt(t,()=>t.s.state!=='up');
assert(t.s.state!=='up','tree fell');assert.strictEqual(t.s.hits,3,'three hits with the starting axe');
frame(250);sweep();
const woodGot=ui.inv.wood;console.log('wood after chop',woodGot);
assert.strictEqual(woodGot,C.LOGS,'all logs collected');
// 3) mine a home rock to empty, then a new day refills it
let rk=nearestOf(ui.rocks.filter(r=>r.isl===0));approach(rk);
assert(dist(rk)<C.REACH,"near rock "+dist(rk).toFixed(2)+" "+JSON.stringify(rk.cell)+" at "+JSON.stringify(L.cellAt(G(),A.pos.x,A.pos.z)));frame(2);assert.strictEqual(ui.target.kind,'rock','button targets the rock');
swingAt(rk,()=>rk.s.left===0);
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
swingAt(pink,()=>pink.s.left===0);frame(120);sweep();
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
// 7) the workbench: walk up, tap, the craft sheet opens
const doc=w.document,B=ui.benches[0],craftEl=doc.getElementById('craft');
assert(B&&L.isSolid(G(),B.cell.c,B.cell.r),'workbench stands on its tile');
assert(doc.getElementById('buildb').classList.contains('hide'),'no Build button before you have anything to place');
goTo(B.cell.c,B.cell.r);steer(B.x,B.z,1.3,80);frame(2);
assert.strictEqual(ui.target&&ui.target.kind,'bench','button targets the workbench');
assert.strictEqual(doc.getElementById('act').getAttribute('aria-label'),'Craft');
tap();frame(2);assert(ui.menuOpen&&!craftEl.classList.contains('hide'),'craft sheet open');
const cards=[...doc.querySelectorAll('#cards .card')];assert.strictEqual(cards.length,3,'three recipes');
const btn=id=>doc.querySelector('#cards .card[data-id="'+id+'"] button');
// stock up so all three can be made (the toy run above already earned some)
Object.assign(ui.inv,{wood:20,stone:10,crystal:2});ui.closeCraft();frame(2);tap();frame(2);
assert(!btn('axe2').disabled,'axe craftable');
btn('axe2').click();frame(3);
assert.strictEqual(ui.kit.tools.axe,2,'sturdy axe made');assert.strictEqual(btn('axe2').textContent,'Made');assert(btn('axe2').disabled,'only once');
assert(ui.doll.axe2.visible||ui.doll.tool!=='axe','sturdy axe in hand');
assert.strictEqual(ui.inv.wood,20-L.CATALOG.axe2.cost.wood);
btn('fence').click();btn('fence').click();btn('fence').click();btn('lamp').click();frame(2);
assert.deepStrictEqual({...ui.kit.bag},{fence:3,lamp:1},'bag holds 3 fences and a lamp');
assert(ui.menuOpen,'still open after crafting');
key('Escape',true);key('Escape',false);frame(2);assert(!ui.menuOpen&&craftEl.classList.contains('hide'),'Esc closes');
// a short craft check with not enough stuff
Object.assign(ui.inv,{wood:0,stone:0,crystal:0});frame(2);tap();frame(2);assert(btn('fence').disabled&&btn('lamp').disabled,'cannot craft with nothing');
doc.getElementById('craftx').click();frame(2);assert(!ui.menuOpen,'X closes');
// 8) sturdy axe fells in two
t=nearestOf(ui.trees);approach(t);hits=swingAt(t,()=>t.s.state!=='up');assert.strictEqual(t.s.hits,2,'two hits with the sturdy axe');frame(250);sweep();
// 9) build mode: place fences in a row, they link, pick one back up
const bb=doc.getElementById('buildb');assert(!bb.classList.contains('hide'),'Build button shows once you have things to place');
const H=ui.islands[0].g;
// find an open 3-tile row of grass, away from the dock, to build along
let row=null;
for(let r=3;r<H.h-3&&!row;r++)for(let c=3;c<H.w-6&&!row;c++){
  let good=true;for(let dc=0;dc<=2;dc++)for(let dr=0;dr<=1;dr++){if(L.groundOf(H,c+dc,r+dr)!=='grass'||L.isSolid(H,c+dc,r+dr))good=false;}
  if(good)row={c,r};
}
assert(row,'found room to build');
goTo(row.c,row.r);
const faceSouth=()=>{A.yaw=0;frame(2);};
const stepEast=()=>{const q=L.center(H,L.cellAt(H,A.pos.x,A.pos.z).c+1,row.r);steer(q.x,q.z,0.2);};
bb.dispatchEvent(new w.Event('pointerdown',{bubbles:true,cancelable:true}));frame(2);
assert(ui.build.on&&bb.classList.contains('on'),'build mode on');assert(!doc.getElementById('tray').classList.contains('hide'),'tray shows');
assert.strictEqual(doc.querySelectorAll('#tray .chip').length,2,'fence and lamp chips');
goTo(row.c,row.r);A.yaw=Math.PI;const nz=A.pos.clone();
{const e=(type,x,y)=>{const ev=new w.Event(type,{bubbles:true});Object.assign(ev,{clientX:x,clientY:y,pointerId:7,pointerType:'touch'});doc.getElementById('c').dispatchEvent(ev);};
 e('pointerdown',100,500);e('pointermove',100,500+C.JOY_R*0.22);frame(20);e('pointerup',100,512);}
assert(Math.abs(Math.cos(A.yaw)-1)<0.05,'a light push turns you to face south');assert(A.pos.distanceTo(nz)<0.01,'...without stepping');
for(let i=0;i<3;i++){goTo(row.c+i,row.r);faceSouth();assert.strictEqual(ui.build.why,'ok','fence spot '+i+' ok');assert.strictEqual(doc.getElementById('act').getAttribute('aria-label'),'Place');tap();frame(30);}
const fences=ui.placed.filter(q=>q.id==='fence');assert.strictEqual(fences.length,3,'three fences placed');assert(!ui.kit.bag.fence,'fence bag empty');
fences.forEach(q=>assert.strictEqual(L.groundOf(H,q.c,q.r),'grass')&&0);
assert(fences.every(q=>q.r===row.r+1&&L.isSolid(H,q.c,q.r)),'fences on the row below, tiles blocked');
const mid=fences.find(q=>q.c===row.c+1).obj.userData.rails;assert(mid.e.visible&&mid.w.visible&&!mid.n.visible,'middle fence links both ways');
// the fence row really blocks walking south
goTo(row.c+1,row.r);for(let i=0;i<40;i++){key('s',true);frame();}key('s',false);frame();
assert(L.cellAt(H,A.pos.x,A.pos.z).r===row.r,'fence stops you');
// facing a fence: button is pick up; picking it up returns it to the bag
assert.strictEqual(ui.build.why,'pick');assert.strictEqual(doc.getElementById('act').getAttribute('aria-label'),'Pick up');
tap();frame(5);assert.strictEqual(ui.kit.bag.fence,1,'fence back in bag');assert.strictEqual(ui.placed.filter(q=>q.id==='fence').length,2);
assert(!L.isSolid(H,row.c+1,row.r+1),'tile free again');
const left=ui.placed.find(q=>q.c===row.c).obj.userData.rails;assert(left.e.visible&&left.w.visible&&!left.n.visible&&!left.s.visible,'lone fence shows as a short segment');
// select the lamp with key 2 and place it in the gap
key('2',true);key('2',false);frame(2);assert.strictEqual(ui.build.sel,'lamp');tap();frame(30);
assert(ui.placed.some(q=>q.id==='lamp'&&q.c===row.c+1&&q.r===row.r+1),'lamp placed in the gap');
// refusals: on water, and next to the dock
const DE=ui.islands[0].dockCell;goTo(DE.c,DE.r+2);key('w',true);frame(3);key('w',false);frame(2);
assert(['dock','pick','empty'].includes(ui.build.why),'dock area refused ('+ui.build.why+')');
// done: B leaves build mode; the action button chops again
key('b',true);key('b',false);frame(2);assert(!ui.build.on&&doc.getElementById('tray').classList.contains('hide'),'B ends build mode');
// placed things survive the hot snapshot shape
assert(ui.placed.every(q=>typeof q.c==='number'&&q.isl===0));
// 10) the joystick still walks
const ev=(type,x,y,id=1)=>{const e=new w.Event(type,{bubbles:true});Object.assign(e,{clientX:x,clientY:y,pointerId:id,pointerType:'touch'});w.document.getElementById('c').dispatchEvent(e);};
goTo(s0.c,s0.r);const p0=A.pos.clone();ev('pointerdown',100,500);ev('pointermove',100,560);frame(20);ev('pointerup',100,560);
console.log('joystick moved z by',(A.pos.z-p0.z).toFixed(2));assert(A.pos.z-p0.z>1);
assert.deepStrictEqual(errs,[]);console.log('renders',renders,'errors',errs.length,'inv',JSON.stringify(ui.inv),'ALL OK');

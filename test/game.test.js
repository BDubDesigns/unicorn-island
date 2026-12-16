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
const ui=w.__ui,A=ui.actor;
const frame=(n=1)=>{for(let i=0;i<n;i++){now+=16;const f=cb;cb=null;f(now);}};
const key=(k,down)=>w.dispatchEvent(new w.KeyboardEvent(down?'keydown':'keyup',{key:k}));
const tap=()=>{key(' ',true);key(' ',false);};
const L=ui.L,C=L.C;
frame(2);
function walkTo(x,z,stop,max=900){
  for(let i=0;i<max;i++){const dx=x-A.pos.x,dz=z-A.pos.z,d=Math.hypot(dx,dz);if(d<stop)break;
    key('d',dx>0.2);key('a',dx<-0.2);key('s',dz>0.2);key('w',dz<-0.2);frame();}
  ['d','a','s','w'].forEach(k=>key(k,false));frame();
  return Math.hypot(x-A.pos.x,z-A.pos.z);
}
function nearest(isl){return ui.trees.filter(t=>t.isl===isl&&t.s.state==='up').sort((a,b)=>Math.hypot(a.x-A.pos.x,a.z-A.pos.z)-Math.hypot(b.x-A.pos.x,b.z-A.pos.z))[0];}
function chop(t,nice){
  tap();
  for(let k=0;k<200&&t.s.state==='up';k++){
    frame();
    if(nice&&ui.swing.on&&!ui.swing.perfect&&ui.swing.t>C.IMPACT-0.06&&ui.swing.t<C.IMPACT) tap();
    if(!nice&&ui.swing.on&&ui.swing.t>C.IMPACT+0.1&&!ui.swing.queued) tap();
  }
}
// 1) chop with good timing on home island
let t=nearest(0),d=walkTo(t.x,t.z,1.9);
console.log("reached tree, dist",d.toFixed(2),"tree",t.x.toFixed(1),t.z.toFixed(1),"me",A.pos.x.toFixed(2),A.pos.z.toFixed(2),"mode",A.mode);
assert(d<C.REACH,'close enough');
chop(t,true);
assert(t.s.state!=='up','tree fell');assert.strictEqual(t.s.bonus,3,'3 nice hits');
frame(250);
const sweep=()=>{for(const l of ui.logs.filter(l=>l.alive)){walkTo(l.x,l.z,0.4,300);frame(30);}};
sweep();
assert.strictEqual(t.s.state,'down');console.log('wood after nice chop',ui.wood,'live logs',ui.logs.filter(l=>l.alive).length);
assert.strictEqual(ui.wood,6,'6 logs collected');
// 2) sail
const I=ui.islands[0];d=walkTo(I.dockEnd.x,I.dockEnd.z,0.6,1500);console.log('to dock end',d.toFixed(2),'pos',A.pos.x.toFixed(1),A.pos.z.toFixed(1));
frame();tap();frame(2);assert.notStrictEqual(A.mode,'walk','boarded');
frame(600);assert.strictEqual(A.isl,1,'arrived on island B');assert.strictEqual(A.mode,'walk');
assert(L.walkable(A.pos.x,A.pos.z,[{t:'b',x0:-99,x1:99,z0:-99,z1:99}]));
// 3) chop on Blossom island with plain timing
t=nearest(1);d=walkTo(t.x,t.z,1.9,2000);console.log('blossom tree dist',d.toFixed(2));assert(d<C.REACH);
chop(t,false);frame(250);sweep();assert.strictEqual(t.s.bonus,0);console.log('wood now',ui.wood);assert.strictEqual(ui.wood,9);
// 4) regrow (step away first)
walkTo(t.x+3,t.z+3,0.5,200);
frame(Math.ceil((C.REGROW+2)/0.016));assert.strictEqual(t.s.state,'up','regrew');assert(t.pivot.visible);
// 5) sail home
const J=ui.islands[1];d=walkTo(J.dockEnd.x,J.dockEnd.z,0.6,3000);tap();frame(650);assert.strictEqual(A.isl,0,'back home');
// 6) the joystick
const ev=(type,x,y,id=1)=>{const e=new w.Event(type,{bubbles:true});Object.assign(e,{clientX:x,clientY:y,pointerId:id,pointerType:'touch'});w.document.getElementById('c').dispatchEvent(e);};
walkTo(0,0,0.5,2000);const p0=A.pos.clone();ev('pointerdown',100,500);ev('pointermove',160,500);frame(30);ev('pointerup',160,500);
console.log('joystick moved x by',(A.pos.x-p0.x).toFixed(2));assert(A.pos.x-p0.x>1);
assert.deepStrictEqual(errs,[]);console.log('renders',renders,'errors',errs.length,'ALL OK');

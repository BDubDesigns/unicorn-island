// Toy 16: real saves (hot snapshot + this phone's localStorage + the cloud db, newest wins), the sound toggle's
// knob, tips that clear the quest pill, and castaways turning round to face you when you talk to them.
const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('assert');
const file=process.argv[2],ex=require('./extract'),THREE=require('three');
THREE.WebGLRenderer=class{constructor(){this.shadowMap={};}setPixelRatio(){}setSize(){}render(s){s.updateMatrixWorld();}};
const html0=fs.readFileSync(file,'utf8');
const tick=()=>new Promise(r=>setImmediate(r));
// opts: hot (hot snapshot data), local (text already in localStorage), cloud (a fake db: { doc, answer } ) 
function boot(o={}){
  const html=html0.replace(/<script[\s\S]*?<\/script>/g,'');
  const dom=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,url:'https://example.org/'}),w=dom.window;
  w.THREE=THREE;w.matchMedia=()=>({matches:false});let cb=null,now=0,snap=null;w.requestAnimationFrame=f=>{cb=f;};
  const errs=[];w.addEventListener('error',e=>errs.push(e.message));
  if(o.local!==undefined)w.localStorage.setItem('unicorn-island-save',o.local);
  w.claude={hot:{data:o.hot,snapshot:f=>{snap=f;}}};
  if(o.cloud)w.claude.use=async n=>n==='db'?o.cloud.db:n==='user'?{id:async()=>'me1'}:null;
  w.eval(ex(file,'logic'));w.eval(ex(file,'main'));
  const frame=(n=1,step=16)=>{for(let i=0;i<n;i++){now+=step;const f=cb;cb=null;if(f)f(now);}};
  if(!o.cloud)frame(5);
  return {w,get ui(){return w.__ui;},doc:w.document,errs,frame,started:()=>!!cb,snap:()=>JSON.parse(JSON.stringify(snap())),local:()=>JSON.parse(w.localStorage.getItem('unicorn-island-save'))};
}
// a fake cloud: one document; onSnapshot answers when told to
function fakeCloud(stored){
  const c={stored,writes:[],listeners:[],paths:[],db:null};
  const ref={set:async d=>{c.writes.push(JSON.parse(JSON.stringify(d)));c.stored=d;},get:async()=>({exists:!!c.stored,data:()=>c.stored,metadata:{fromCache:false}}),
    onSnapshot:(next,err)=>{c.listeners.push(next);return()=>{c.listeners=c.listeners.filter(f=>f!==next);};}};
  c.db={doc:p=>{c.paths.push(p);return ref;}};
  c.answer=(cached)=>c.listeners.slice().forEach(f=>f({exists:!!c.stored,data:()=>c.stored,metadata:{fromCache:!!cached}}));
  return c;
}
const L=(()=>{const m={exports:{}};new Function('module',ex(file,'logic'))(m);return m.exports;})();

(async()=>{
// ---- rules ----
assert.strictEqual(L.SAVE_V,16);
assert.strictEqual(L.saveVer({day:3}),15,'saves from before toy 16 count as version 15');
assert.strictEqual(L.saveAt({day:3}),0,'and as made at time 0');
const old={day:2},a={day:3,at:100},b={day:4,at:200};
assert.strictEqual(L.pickSave([old,a,b]),b,'newest wins');assert.strictEqual(L.pickSave([b,a]),b);
assert.strictEqual(L.pickSave([old,null,undefined]),old,'an old save on its own still loads');
assert.strictEqual(L.pickSave([{},null]),null,'empty saves are skipped');
assert.strictEqual(L.pickSave([old,{day:9}]),old,'ties go to the first');
const st=L.stampSave({day:1},5);assert(st.v===16&&st.at===5&&st.day===1,'stamped with version and time');
assert.strictEqual(L.saveKey({day:1,at:5}),L.saveKey({day:1,at:9}),'the time stamp alone is no change');
assert.strictEqual(L.readSave('nope'),null);assert.strictEqual(L.readSave('[1]'),null);assert.deepStrictEqual(L.readSave('{"day":2}'),{day:2});

// ---- an old (toy 15) hot save still loads, and goes into localStorage at once with a version ----
let g=boot({hot:{day:5,t:100,bar:[{id:'wood',n:7},null,null,null,null]}});
assert.deepStrictEqual(g.errs,[]);
assert.strictEqual(g.ui.clock.day,5,'old hot save loaded');
let ls=g.local();assert(ls&&ls.v===16&&ls.at>0&&ls.day===5&&ls.bar[0].id==='wood','written to the phone straight away, stamped');
const s1=g.snap();assert(s1.v===16&&s1.at>0&&s1.day===5,'the hot snapshot carries the version and time too');

// ---- saving often: every few seconds, and when the game is hidden ----
g.ui.L.addTo(g.ui.bar,'stone',3);g.frame(1,16);g.frame(1,4100);
assert.strictEqual(g.ui.L.countOf(g.local().bar,'stone'),3,'saved again within a few seconds');
g.ui.L.addTo(g.ui.bar,'stone',2);Object.defineProperty(g.doc,'visibilityState',{value:'hidden',configurable:true});g.doc.dispatchEvent(new g.w.Event('visibilitychange'));
assert.strictEqual(g.ui.L.countOf(g.local().bar,'stone'),5,'saved the moment the game is hidden');

// ---- reopening: a newer save on the phone beats an older hot snapshot ----
const later=L.stampSave({day:8,t:200,bar:[{id:'claw',n:2},null,null,null,null]},Date.now());
g=boot({hot:{day:5,t:100},local:JSON.stringify(later)});
assert.strictEqual(g.ui.clock.day,8,'the newer phone save wins');assert.strictEqual(g.ui.L.countOf(g.ui.bar,'claw'),2);
g=boot({hot:L.stampSave({day:9,t:50},Date.now()+1000),local:JSON.stringify(later)});
assert.strictEqual(g.ui.clock.day,9,'a newer hot snapshot (an update mid-game) wins over the phone');
g=boot({local:'{broken'});assert.deepStrictEqual(g.errs,[]);assert.strictEqual(g.ui.clock.day,1,'a broken save means a fresh game, not a crash');

// ---- the cloud: boot waits for its real answer, newest wins, and nothing is written before it answers ----
let c=fakeCloud(L.stampSave({day:12,t:300,bar:[{id:'meat',n:4},null,null,null,null]},Date.now()));
g=boot({hot:{day:5},local:JSON.stringify(later),cloud:c});
await tick();await tick();
assert(!g.started(),'waiting for the cloud');
c.answer(true);await tick();assert(!g.started(),'a cached copy is not the answer');
c.answer(false);await tick();
assert(g.started(),'started once the cloud answered');g.frame(5);
assert.deepStrictEqual(g.errs,[]);
assert.strictEqual(c.paths[0],'data/users/me1/island','your own private document');
assert.strictEqual(g.ui.clock.day,12,'the cloud save was newest, so it loaded');assert.strictEqual(g.ui.L.countOf(g.ui.bar,'meat'),4);
assert.strictEqual(c.writes.length,0,'nothing written to the cloud on load');
g.ui.L.addTo(g.ui.bar,'wood',6);g.frame(1,5100);await tick();
assert.strictEqual(c.writes.length,1,'first cloud save a few seconds in');const w1=c.writes[0];
assert(w1.v===16&&w1.at>0&&g.ui.L.countOf(w1.bar,'wood')===6,'the cloud copy is the full save, stamped');
g.frame(1,1000);await tick();assert.strictEqual(c.writes.length,1,'then not again until 30 seconds have passed');
g.frame(1,30000);await tick();assert.strictEqual(c.writes.length,2,'every 30 seconds');

// an empty cloud: the phone's save loads, and goes up to the cloud
c=fakeCloud(null);g=boot({local:JSON.stringify(later),cloud:c});await tick();await tick();c.answer(false);await tick();g.frame(5);
assert.strictEqual(g.ui.clock.day,8,'empty cloud: the phone save loads');g.frame(1,5100);await tick();
assert(c.writes.length===1&&c.writes[0].day>=8,'and is copied up to the cloud');

// the cloud never answers: the game starts anyway after a few seconds, and never writes to the cloud
c=fakeCloud(L.stampSave({day:20},Date.now()+5000));g=boot({local:JSON.stringify(later),cloud:c});await tick();await tick();
await new Promise(r=>setTimeout(r,6300));
assert(g.started(),'started without the cloud');g.frame(5);assert.strictEqual(g.ui.clock.day,8);
g.frame(1,40000);await tick();assert.strictEqual(c.writes.length,0,'no cloud writes before the cloud has answered');
// ...then it answers late with a newer save: nothing is overwritten, the newer save waits on the phone, and a tip says so
c.answer(false);await tick();
assert(g.ui.saves.hold,'saving held');assert.strictEqual(g.local().day,20,'the newer cloud save is kept on the phone for next time');
assert(/newer save/.test(g.doc.getElementById('hint').textContent),'a tip says to reopen');
g.frame(1,40000);await tick();assert.strictEqual(c.writes.length,0,'the cloud is not overwritten');assert.strictEqual(g.local().day,20,'nor the phone');
assert.strictEqual(g.snap().day,20,'an update mid-game carries the held save, not the old one');

// ---- start over: the fresh start is a save of its own, so the old island can't come back ----
c=fakeCloud(null);g=boot({local:JSON.stringify(later),cloud:c});await tick();await tick();c.answer(false);await tick();g.frame(5);
g.w.location.reload=()=>{};g.ui.startOver();await tick();await tick();
const wipe=g.local();assert(wipe.at>=later.at&&!wipe.day&&!wipe.bar,'the phone now holds a fresh start, stamped newer');
assert(c.writes.length===1&&!c.writes[0].day,'and so does the cloud');
g=boot({local:JSON.stringify(wipe),hot:{day:8}});assert.strictEqual(g.ui.clock.day,1,'next boot is a brand new island');

// ---- the sound toggle's knob fits its track ----
const css=html0.match(/\.tog\{[^}]*\}/)[0],knob=html0.match(/\.tog::after\{[^}]*\}/)[0],on=html0.match(/\.tog\.on::after\{[^}]*\}/)[0];
const px=(s,k)=>+(s.match(new RegExp('(?:^|[;{])'+k+':(-?[\\d.]+)px'))||[])[1];
assert(/box-sizing:border-box/.test(knob),'the knob counts its border in its size');
const W=62-6,H=34-6,k=px(knob,'width'),top=px(knob,'top'),left=px(knob,'left'),tx=+on.match(/translateX\(([\d.]+)px\)/)[1];
assert(/width:62px;height:34px/.test(css)&&/border:3px/.test(css),'track is 62x34 with a 3px border');
assert.strictEqual(top*2+k,H,'knob centred top to bottom');assert.strictEqual(left,top,'same gap at the side as top and bottom');
assert.strictEqual(left+tx+k+left,W,'switched on, the knob sits the same gap from the right: not clipped');

// ---- tips clear the quest pill ----
g=boot({});const ui=g.ui,d=g.doc;
const rect=(el,f)=>{el.getBoundingClientRect=()=>{const r=f();return {top:r.top,bottom:r.bottom,height:r.bottom-r.top,left:0,right:100,width:100};};};
rect(d.querySelector('.hud'),()=>({top:12,bottom:140}));
const job=d.getElementById('job');rect(job,()=>{const t=parseFloat(job.style.top)||62;return {top:t,bottom:t+40};});
ui.setPill('axe','Chop down a tree','0/1');
assert.strictEqual(job.style.top,'148px','the quest pill goes under the place and day pills');
ui.showHint('Drag on the left side to walk',4);
assert(parseFloat(d.getElementById('hint').style.top)>=188+12,'the walking tip sits below the quest pill');
// the top row grows later (fonts arriving): pill and tip follow within half a second
rect(d.querySelector('.hud'),()=>({top:12,bottom:180}));ui.showHint('Drag on the left side to walk',4);g.frame(40);
assert.strictEqual(job.style.top,'188px');assert(parseFloat(d.getElementById('hint').style.top)>=228+12,'tip moved with it');

// ---- talking turns a castaway all the way round to face you ----
assert(!/GUIDE_TURN/.test(html0),'no more clamp toward the camera');
const cc=g.ui.cheatCam,near=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<1e-6;
assert(near(cc(0),0),'already facing the camera: no change');
assert(near(cc(Math.PI/2),Math.PI/2-0.3*Math.PI/2),'side on: turned 30% toward the camera');assert(near(cc(-Math.PI/2),-Math.PI/2+0.3*Math.PI/2),'other side too');
assert(near(cc(3),3+0.6)||near(cc(3),3-0.6),'facing away: turned at most 0.6 toward the camera');
assert(Math.cos(cc(3))<Math.cos(3)+0.6&&Math.cos(cc(3))>Math.cos(3),'and it really is toward the camera');
// a castaway beside you turns to you and a bit toward the camera; you do the same, but only for the talk
const o=g.ui.npcOf('owliver'),A=g.ui.actor;o.sit=false;o.pos.set(A.pos.x-2,o.pos.y,A.pos.z);g.ui.faceEachOther(o);
assert(Math.sin(o.yaw)>0.8&&Math.cos(o.yaw)>0.3,'Owliver on your left faces you, turned a bit toward the camera');
assert(Math.sin(A.yaw)<-0.8&&Math.cos(A.yaw)>0.3,'and you face him, turned a bit toward the camera');
console.log('toy 16: saves (hot, phone, cloud, newest wins), toggle, tips under the pill, face you when talking ALL OK');
process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});

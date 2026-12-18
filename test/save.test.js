// Loads the page with an old (toy 3) save and a toy 4 save, and checks both come back right.
const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('assert');
const file=process.argv[2],ex=require('./extract'),THREE=require('three');
THREE.WebGLRenderer=class{constructor(){this.shadowMap={};}setPixelRatio(){}setSize(){}render(s){s.updateMatrixWorld();}};
function boot(data){
  const html=fs.readFileSync(file,'utf8').replace(/<script[\s\S]*?<\/script>/g,'');
  const dom=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window;
  w.THREE=THREE;w.matchMedia=()=>({matches:false});let cb=null,now=0,snap=null;w.requestAnimationFrame=f=>{cb=f;};
  const errs=[];w.addEventListener('error',e=>errs.push(e.message));
  w.claude={hot:{data,snapshot:f=>{snap=f;}}};
  w.eval(ex(file,'logic'));w.eval(ex(file,'main'));
  for(let i=0;i<5;i++){now+=16;const f=cb;cb=null;f(now);}
  return {ui:w.__ui,errs,snap:()=>JSON.parse(JSON.stringify(snap()))};
}
const L0=boot({}).ui.L,H=L0.makeGrid(L0.MAPS.home,0,0);
// a free grass tile for a chest
let spot=null;for(let r=3;r<H.h-3&&!spot;r++)for(let c=3;c<H.w-3&&!spot;c++)if(L0.groundOf(H,c,r)==='grass'&&!'TRWB@D'.includes(L0.MAPS.home[r][c]))spot={c,r};
// toy 3 save: counts in inv, placeables in kit.bag
let a=boot({inv:{wood:62,stone:3,crystal:0},kit:{tools:{axe:2},bag:{fence:4,lamp:1}},placed:[{id:'lamp',isl:0,c:spot.c,r:spot.r}],day:3,t:10});
const has=(ui,id)=>ui.L.countOf(ui.bar,id);
assert.deepStrictEqual(a.errs,[]);
assert.strictEqual(has(a.ui,'wood'),62,'old wood comes across');assert.strictEqual(a.ui.bar.filter(q=>q&&q.id==='wood').length,2,'62 wood is two stacks (cap 50)');
assert(has(a.ui,'stone')===3&&has(a.ui,'fence')===4&&has(a.ui,'lamp')===1,'stone, fences and lamp move into the bar');
assert(a.ui.kit.tools.axe===2&&!a.ui.kit.bag,'the sturdy axe stays in hand, no bag');
assert(a.ui.placed.some(q=>q.id==='lamp'&&q.c===spot.c),'placed lamp restored');assert.strictEqual(a.ui.clock.day,3);
const s=a.snap();assert(Array.isArray(s.bar)&&s.bar.length===5&&!s.inv,'new snapshot shape');
// toy 4 save with a chest and its contents
const b=boot({bar:[{id:'meat',n:2},null,{id:'shellCracked',n:1},null,null],kit:{tools:{axe:1}},placed:[{id:'chest',isl:0,c:spot.c,r:spot.r,store:[{id:'wood',n:30},null,{id:'claw',n:2}]}]});
assert.deepStrictEqual(b.errs,[]);
const ch=b.ui.placed.find(q=>q.id==='chest');assert(ch&&ch.store.length===10,'chest restored with 10 slots');
assert(b.ui.L.countOf(ch.store,'wood')===30&&b.ui.L.countOf(ch.store,'claw')===2,'chest contents restored');
assert(has(b.ui,'meat')===2&&has(b.ui,'shellCracked')===1,'bar restored');
assert.deepStrictEqual(b.snap().placed[0].store.filter(Boolean),[{id:'wood',n:30},{id:'claw',n:2}],'chest contents saved');
assert.strictEqual(b.ui.crabs.length,b.ui.L.C.CRABS,'crabs set up after loading');
console.log('save: old and new saves load, ALL OK');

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
assert(a.ui.L.equipped(a.ui.kit,'axe')==='axe2'&&a.ui.L.equipped(a.ui.kit,'pick')==='pick'&&!a.ui.kit.bag&&!a.ui.kit.tools,'the sturdy axe stays on, in the new gear slots');
assert.strictEqual(a.ui.health.hp,a.ui.L.C.HEARTS,'old saves start with full hearts');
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
// toy 5 save: night time, a bed, a sapling, a glimmer rock and a shell on the beach
// the home map as it was before toy 7 (18 rows, centred on 0,0): old saves put world x,z in it
const G0=L0.makeGrid(L0.MAPS.home.slice(0,18),0,0);['T','R','W'].forEach(ch=>G0.marks[ch].forEach(q=>L0.setSolid(G0,q.c,q.r,true)));
const free=[];for(let r=3;r<G0.h-3;r++)for(let c=3;c<G0.w-3;c++)if(L0.groundOf(G0,c,r)==='grass'&&L0.spaced(G0,c,r)&&!'TRWB@D'.includes(L0.MAPS.home[r][c]))free.push({c,r});
const far=(a,b)=>Math.max(Math.abs(a.c-b.c),Math.abs(a.r-b.r))>2;
const sap=free.find(k=>far(k,spot)),gl=free.find(k=>far(k,spot)&&far(k,sap)),sand=L0.center(G0,6,16);
const c5=boot({bar:[{id:'wood',n:3},null,null,null,null],kit:{tools:{axe:1}},placed:[{id:'bed',isl:0,c:spot.c,r:spot.r}],day:6,t:700,
  grown:[{c:sap.c,r:sap.r,young:true}],glimmer:{c:gl.c,r:gl.r,left:1},finds:[{id:'shellCracked',isl:0,x:sand.x,z:sand.z}]});
assert.deepStrictEqual(c5.errs,[]);
assert(c5.ui.clock.day===6&&c5.ui.clock.t>=700&&c5.ui.sky.night,'night time comes back');
assert(c5.ui.placed.some(q=>q.id==='bed'),'bed restored');
const yt=c5.ui.trees.find(t=>t.extra);assert(yt&&yt.young&&yt.cell.c===sap.c,'sapling restored, still young');
assert(c5.ui.glimmer&&c5.ui.glimmer.cell.c===gl.c&&c5.ui.glimmer.s.left===1,'glimmer rock restored, part mined');
assert(c5.ui.drops.some(d=>d.alive&&d.find&&d.item==='shellCracked'),'beach shell restored');
assert(c5.ui.drops.filter(d=>d.alive&&d.find).every(d=>c5.ui.L.groundAt(c5.ui.islands[0].g,d.x,d.z)==='sand'),'old world positions still land on the same beach after the island grew');
const s5=c5.snap();assert(s5.grown.length===1&&s5.glimmer.left===1&&s5.finds.length===1&&s5.placed[0].id==='bed','all of it saved again');
// a toy 4 save made late in its 4 minute day still loads as daytime
assert(!a.ui.sky.night,'old saves wake up in daylight');
const fresh=boot({}).ui;assert(fresh.clock.day===1&&fresh.clock.t>=fresh.L.C.START_T&&fresh.sky.day===1&&fresh.sky.sun>0.9,'a brand new game starts in morning light, not at dark dawn');
// toy 6 save: gear (gloves on, pickaxe off in the bar), 3 hearts, things left where you fainted
const sand2=L0.center(G0,7,16);
const c6=boot({bar:[{id:'pick',n:1},{id:'wood',n:9},null,null,null],kit:{gear:[{id:'axe2',n:1},null,{id:'gloves',n:1}]},hp:3,lost:[{id:'wood',isl:0,x:sand2.x,z:sand2.z},{id:'stone',isl:0,x:sand2.x+0.3,z:sand2.z}]});
assert.deepStrictEqual(c6.errs,[]);
assert(c6.ui.L.equipped(c6.ui.kit,'axe')==='axe2'&&!c6.ui.L.equipped(c6.ui.kit,'pick')&&c6.ui.L.equipped(c6.ui.kit,'weapon')==='gloves'&&has(c6.ui,'pick')===1,'gear comes back exactly');
assert.strictEqual(c6.ui.health.hp,3,'hearts come back');
assert.strictEqual(c6.ui.drops.filter(d=>d.alive&&d.lost).length,2,'things you left behind are still there');
const s6=c6.snap();assert(s6.kit.gear[2].id==='gloves'&&s6.kit.gear[1]===null&&s6.hp===3&&s6.lost.length===2,'and all of it is saved again');
assert.strictEqual(boot({hp:0}).ui.health.hp,1,'a save made mid-faint wakes with a heart');
assert(!c6.ui.uni.met&&!c6.ui.islands[0].onFoot(...(k=>[k.c,k.r])(c6.ui.L.cellAt(c6.ui.islands[0].g,c6.ui.uni.pos.x,c6.ui.uni.pos.z))),'a toy 6 save: your unicorn waits across the river, not met yet');
// toy 7 save: met and named, wearing the crown, two starflowers picked today
const c7=boot({bar:[{id:'starflower',n:2},null,null,null,null],kit:{gear:[{id:'axe',n:1},{id:'pick',n:1},null],wear:['crown']},uni:{met:true,name:'Pudding<script>'},blooms:[0,3]});
assert.deepStrictEqual(c7.errs,[]);
assert(c7.ui.uni.met&&c7.ui.uni.name==='Puddingscript','your unicorn and its (cleaned) name come back');
assert(c7.ui.uni.crown.visible&&c7.ui.L.wears(c7.ui.kit,'crown'),'still wearing the flower crown');
assert(c7.ui.blooms[0].picked&&c7.ui.blooms[3].picked&&!c7.ui.blooms[1].picked,'picked starflowers stay picked until sunrise');
const st7=c7.ui.islands[0].g.marks['@'][0],sp7=c7.ui.L.center(c7.ui.islands[0].g,st7.c,st7.r),du=Math.hypot(c7.ui.uni.pos.x-sp7.x,c7.ui.uni.pos.z-sp7.z);
assert(du>1.5&&du<6&&c7.ui.L.canStand(c7.ui.islands[0].g,c7.ui.uni.pos.x,c7.ui.uni.pos.z,c7.ui.L.C.UNI_R),'your unicorn waits beside the start ('+du.toFixed(1)+')');
assert(!c7.ui.nameOpen&&c7.ui.uni.state==='idle','no naming again');
const s7=c7.snap();assert(s7.uni.met&&s7.uni.name==='Puddingscript'&&s7.kit.wear.join()==='crown'&&s7.blooms.join()==='0,3','and saved again');
// toy 7 fixes: a stack you dropped on the grass, and what the sea owes you
const sp8=c7.ui.L.center(c7.ui.islands[0].g,10,12);
const c8=boot({lost:[{id:'wood',n:12,isl:0,x:sp8.x,z:sp8.z}],sea:[{id:'crystal',n:3}]});
assert.deepStrictEqual(c8.errs,[]);
assert(c8.ui.drops.some(d=>d.alive&&d.item==='wood'&&d.n===12),'a dropped stack comes back whole');
assert(c8.ui.seaLost.length===1&&c8.ui.seaLost[0].n===3,'and the sea still owes you');
const s8=c8.snap();assert(s8.lost[0].n===12&&s8.sea[0].id==='crystal','saved again');
console.log('save: old and new saves load, ALL OK');

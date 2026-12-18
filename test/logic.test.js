const assert=require('assert'),vm=require('vm');
const src=require('./extract')(process.argv[2],'logic');
const ctx={module:{exports:{}}};vm.createContext(ctx);vm.runInContext(src,ctx);const L=ctx.module.exports,C=L.C;
let n=0;const ok=(c,m)=>{assert(c,m);n++;};
// joystick
let v=L.joyVec(0,0);ok(v.m===0,'zero');v=L.joyVec(200,0);ok(Math.abs(v.m-1)<1e-9&&v.kx===C.JOY_R,'clamp');v=L.joyVec(3,0);ok(v.m===0,'deadzone');

// ---- grid ----
const g=L.makeGrid(['~~~~~','~ggg~','~gTg~','~ggg~','~~D~~'],0,0);
ok(g.w===5&&g.h===5,'size');
let p=L.center(g,2,2);ok(Math.abs(p.x)<1e-9&&Math.abs(p.z)<1e-9,'centre tile at origin');
let k=L.cellAt(g,p.x,p.z);ok(k.c===2&&k.r===2,'cellAt inverts center');
k=L.cellAt(g,p.x+C.TILE*0.49,p.z-C.TILE*0.49);ok(k.c===2&&k.r===2,'cellAt inside tile');
for(let r=0;r<5;r++)for(let c=0;c<5;c++){const q=L.center(g,c,r),kk=L.cellAt(g,q.x,q.z);ok(kk.c===c&&kk.r===r,'roundtrip '+c+','+r);}
ok(L.groundOf(g,0,0)===null&&L.groundOf(g,1,1)==='grass'&&L.groundOf(g,2,4)==='dock','ground types');
ok(L.heightAt(g,p.x,p.z)===L.HEIGHT.grass,'height');
// standing: a walker must keep all of its body on land
const t11=L.center(g,1,1);
ok(L.canStand(g,t11.x,t11.z),'stand on grass');
ok(!L.canStand(g,t11.x-C.TILE/2+C.BODY*0.5,t11.z),'body hangs over water');
// blockers: tree tile marked solid; its inset box blocks, the margin does not
L.g=g;(g.marks.T||[]).forEach(q=>L.setSolid(g,q.c,q.r,true));
ok(L.isSolid(g,2,2),'tree solid');
ok(!L.canStand(g,p.x,p.z),'cannot stand in a tree');
ok(L.canStand(g,p.x+C.TILE/2-C.INSET+C.BODY+0.01,p.z+C.TILE),'can pass beside the tree');
// sliding: walk diagonally into the tree's side and keep moving along it
const sx=p.x-C.TILE,sz=p.z+0.2;let m=L.move(g,sx,sz,sx+1.2,sz-0.3);
ok(m[0]===sx&&m[1]<sz,'blocked on x, slides on z');
m=L.move(g,t11.x,t11.z,t11.x-1.5,t11.z);ok(m[0]===t11.x,'stops at the coast');
// paths go around blockers and end beside a solid goal
let pa=L.path(g,{c:1,r:1},{c:3,r:3});ok(pa&&pa.length===5&&pa.every(q=>!L.isSolid(g,q.c,q.r)),'path around tree');
pa=L.path(g,{c:1,r:2},{c:2,r:2});ok(pa.length===1,'beside a solid goal already');
ok(L.reachCount(g,1,1)===L.openCount(g),'all open tiles reachable');
ok(!L.spaced(g,1,1)&&L.spaced(g,0,4),'spacing check');

// ---- the real maps ----
for(const name of ['home','pebble']){
  const M=L.MAPS[name],G=L.makeGrid(M,0,0);
  ok(M.every(r=>r.length===M[0].length),name+' rows even');
  ['T','R','W'].forEach(ch=>(G.marks[ch]||[]).forEach(q=>L.setSolid(G,q.c,q.r,true)));
  for(const ch of ['T','R','W'])(G.marks[ch]||[]).forEach(q=>ok(L.spaced(G,q.c,q.r),name+' '+ch+' at '+q.c+','+q.r+' has a one-tile gap'));
  const D=G.marks.D,B=G.marks.B;ok(D&&D.length>=2&&B&&B.length===1,name+' has a dock and a mooring');
  const end=D.find(d=>Math.abs(d.c-B[0].c)+Math.abs(d.r-B[0].r)===1);ok(end,name+' mooring sits beside a dock end');
  ok(L.reachCount(G,end.c,end.r)===L.openCount(G),name+': every open tile reachable from the dock');
  if(name==='home'){ok(G.marks['@'].length===1,'start');ok(G.w*G.h>=22*18,'home is bigger');ok(G.marks.R.length>=3,'home rocks');ok(G.marks.W&&G.marks.W.length===1,'one workbench');
    const s0=G.marks['@'][0],wb=G.marks.W[0];ok(Math.abs(s0.c-wb.c)+Math.abs(s0.r-wb.r)<=3,'workbench is near the start');}
  if(name==='pebble'){
    const seen=new Set();
    for(let day=1;day<=30;day++){
      const G2=L.makeGrid(M,0,0);(G2.marks.T||[]).forEach(q=>L.setSolid(G2,q.c,q.r,true));
      const s=L.rockSpots(G2,day,C.PEBBLE_ROCKS,C.PEBBLE_PINK,D);
      ok(s.length===C.PEBBLE_ROCKS,'day '+day+' has '+C.PEBBLE_ROCKS+' rocks (got '+s.length+')');
      ok(s.filter(q=>q.kind==='crystal').length===C.PEBBLE_PINK,'pink rocks');
      s.forEach(q=>{ok(L.groundOf(G2,q.c,q.r)==='stone','on stone');ok(L.spaced(G2,q.c,q.r),'rock spaced');L.setSolid(G2,q.c,q.r,true);});
      ok(L.reachCount(G2,end.c,end.r)===L.openCount(G2),'day '+day+' nothing walled off');
      ok(s.every(q=>Math.abs(q.c-end.c)>1||Math.abs(q.r-end.r)>2),'dock kept clear');
      seen.add(s.map(q=>q.c+','+q.r).join(' '));
      const again=L.rockSpots(L.makeGrid(M,0,0),day,C.PEBBLE_ROCKS,C.PEBBLE_PINK,D);
    }
    ok(seen.size>=25,'layouts change from day to day ('+seen.size+' different in 30 days)');
    const a=L.rockSpots(L.makeGrid(M,0,0),5,9,2,D),b=L.rockSpots(L.makeGrid(M,0,0),5,9,2,D);ok(JSON.stringify(a)===JSON.stringify(b),'same day, same layout');
  }
}

// ---- mining and the day ----
let rk=L.newRock('stone'),got=0;
for(let i=0;i<C.ROCK_HITS;i++){const h=L.hitRock(rk);got+=h.n;ok(h.item==='stone','stone');ok(h.spent===(i===C.ROCK_HITS-1),'spent on last hit');}
ok(got===C.ROCK_HITS,'one stone per hit');ok(L.hitRock(rk)===null,'spent rock gives nothing');
ok(L.refillRock(rk)&&rk.left===C.ROCK_HITS,'refill');ok(!L.refillRock(rk),'refill on full rock does nothing');
rk=L.newRock('crystal');ok(L.hitRock(rk).item==='crystal'&&rk.left===C.CRYSTAL_HITS-1,'crystal rock');
const ck=L.newClock();ok(L.tickClock(ck,C.DAY-1)===0&&ck.day===1,'same day');ok(L.tickClock(ck,2)===1&&ck.day===2,'next day');ok(L.tickClock(ck,C.DAY*2)===2&&ck.day===4,'two days at once');
// ---- the quick bar: slots, stack caps, no weight ----
ok(C.BAR===5&&C.CHEST_SLOTS===10,'5 bar slots, 10 chest slots');
ok(L.capOf('sand')===50&&L.capOf('wood')===50&&L.capOf('stone')===50,'bulk stacks to 50');ok(L.capOf('crystal')===20,'rare stacks to 20');
ok(L.capOf('meat')===10&&L.capOf('claw')===10&&L.capOf('shellCracked')===10,'creature drops stack to 10');ok(L.capOf('shellIntact')===1&&L.capOf('chest')===1,'whole shells and chests do not stack');
ok(L.TIER.food===5&&L.TIER.one===1,'cooked food 5, tools and gear 1');ok(L.capOf('mystery')===10&&L.nameOf('meat')==='Crab meat'&&L.nameOf('chest')==='Shell chest','unknown items still have a cap; names come from items or the catalog');
for(const id in L.ITEMS)ok(L.ITEMS[id].name&&L.capOf(id)>=1,id+' has a name and a cap');
let bar=L.newSlots(5);ok(bar.length===5&&L.slotsEmpty(bar),'starts empty');
let touched=[];ok(L.addTo(bar,'wood',3,touched)===0&&bar[0].id==='wood'&&bar[0].n===3&&touched.join()==='0','first wood goes in slot 1');
ok(L.addTo(bar,'wood',50)===0&&bar[0].n===50&&bar[1].n===3,'tops up a stack, then spills into the next slot');
ok(L.countOf(bar,'wood')===53&&L.roomFor(bar,'wood')===47+3*50,'counts and room');
L.addTo(bar,'stone',1);L.addTo(bar,'crystal',1);L.addTo(bar,'shellIntact',1);ok(!L.slotsEmpty(bar)&&bar.every(Boolean),'bar can fill up');
ok(L.roomFor(bar,'meat')===0&&L.addTo(bar,'meat',1)===1,'full bar: nothing new fits, the leftover comes back');
ok(L.roomFor(bar,'wood')===47&&L.addTo(bar,'wood',1)===0,'a full bar still tops up stacks it has');
ok(L.addTo(bar,'shellIntact',1)===1,'a second whole shell needs its own slot');
ok(!L.takeFrom(bar,'stone',2)&&bar[2].n===1,'cannot take more than you have, and nothing is taken');
ok(L.takeFrom(bar,'wood',4)&&bar[1]===null&&bar[0].n===50,'takes from the last stack first and frees the slot');
ok(L.takeFrom(bar,'stone',1)&&bar[2]===null,'emptied slot goes back to empty');
const ch=L.newSlots(10);ok(L.moveSlot(bar,0,ch)===50&&bar[0]===null&&ch[0].n===50,'move a whole stack across');
ok(L.moveSlot(bar,0,ch)===0,'moving an empty slot moves nothing');
L.addTo(bar,'wood',20);L.addTo(bar,'stone',5);const cl=L.cloneSlots(bar);cl[0].n=1;ok(bar[0].n===20,'clone is a copy');
ok(L.quickStack(bar,ch)===20&&L.countOf(ch,'wood')===70&&L.countOf(bar,'stone')===5&&L.countOf(bar,'crystal')===1,'quick stack moves only what the chest already holds');
ok(L.quickStack(bar,ch)===0,'quick stack again: nothing left to move');
const tiny=L.newSlots(1);L.addTo(tiny,'wood',45);const src2=L.newSlots(1);L.addTo(src2,'wood',10);ok(L.moveSlot(src2,0,tiny)===5&&src2[0].n===5,'partial move when the other side runs out of room');

// ---- swing: no timing game, pressing during a swing queues the next ----
const run=(s,t)=>{let ev=[];for(let i=0;i<Math.round(t/0.01);i++)ev=ev.concat(L.step(s,0.01));return ev;};
let s=L.newSwing();ok(L.press(s)==='start','start');let ev=run(s,C.IMPACT+0.02);ok(ev.includes('impact')&&ev.length===1,'one plain impact');
ok(L.inWindow===undefined&&!('perfect' in s),'no timing window left');
ok(L.press(s)==='queued','press mid-swing queues');ev=run(s,C.SWING);ok(ev.includes('restart'),'queued restart');
s=L.newSwing();L.press(s);L.press(s);L.press(s);ev=run(s,C.SWING+0.02);ok(ev.filter(e=>e==='impact').length===1&&ev.includes('restart'),'mashing just queues one more');
s=L.newSwing();L.press(s);ev=run(s,C.SWING+0.02);ok(ev.includes('end')&&!ev.includes('restart')&&!s.on,'single swing ends');
// ---- trees and axes ----
let kit=L.newKit();ok(L.axeHits(kit)===3,'starting axe: 3 hits');
const t=L.newTree();ok(L.hitTree(t,L.axeHits(kit))==='hit');ok(L.hitTree(t,3)==='hit');ok(L.hitTree(t,3)==='fell');ok(L.logsOf(t)===C.LOGS,'always 3 logs');
L.felled(t);ok(L.hitTree(t,3)==='none','no hit on stump');ok(!L.tickTree(t,C.REGROW-1,false));ok(!L.tickTree(t,2,true),'blocked');ok(L.tickTree(t,0.1,false)&&t.state==='up'&&t.hits===0,'regrow');
// ---- catalog and crafting ----
ok(L.RECIPES.length===4&&L.RECIPES.every(id=>L.CATALOG[id]),'four recipes, all in the catalog');
for(const id in L.CATALOG){const it=L.CATALOG[id];ok(it.name&&it.desc&&it.cost&&Object.keys(it.cost).every(k=>L.ITEMS[k]&&it.cost[k]>0),id+' row is complete');ok(it.kind==='tool'?L.TOOLS[it.tool][it.level]:it.block===1||it.block===2,id+' kind fields');}
ok(L.CATALOG.chest.cost.shellIntact===1&&L.CATALOG.chest.cost.wood>0&&L.placeable('chest')&&!L.placeable('axe2')&&!L.placeable('wood'),'shell chest: a whole shell plus wood, and you place it');
let inv2=L.newSlots(5);
ok(L.craftCheck(inv2,kit,'axe2')==='short'&&L.craft(inv2,kit,'axe2')==='short'&&kit.tools.axe===1,'cannot craft with nothing');
ok(JSON.stringify(L.shortOf(inv2,L.CATALOG.lamp.cost))===JSON.stringify(L.CATALOG.lamp.cost),'short of the whole cost');
L.addTo(inv2,'wood',20);L.addTo(inv2,'stone',6);L.addTo(inv2,'crystal',1);
ok(L.craft(inv2,kit,'axe2')==='ok'&&kit.tools.axe===2&&L.countOf(inv2,'wood')===20-L.CATALOG.axe2.cost.wood&&L.countOf(inv2,'stone')===6-L.CATALOG.axe2.cost.stone,'sturdy axe made, cost paid');
ok(!inv2.some(q=>q&&q.id==='axe2'),'tools do not take a slot');
ok(L.axeHits(kit)===2,'sturdy axe: 2 hits');ok(L.craftCheck(inv2,kit,'axe2')==='owned'&&L.craft(inv2,kit,'axe2')==='owned','only made once');
const t2=L.newTree();ok(L.hitTree(t2,L.axeHits(kit))==='hit'&&L.hitTree(t2,L.axeHits(kit))==='fell','tree falls in 2 with the sturdy axe');
ok(L.craft(inv2,kit,'fence')==='ok'&&L.countOf(inv2,'fence')===1&&L.craft(inv2,kit,'fence')==='ok'&&L.countOf(inv2,'fence')===2,'fences go in the bar and stack');
ok(L.craft(inv2,kit,'lamp')==='ok'&&L.countOf(inv2,'lamp')===1&&L.countOf(inv2,'crystal')===0,'lamp uses crystal');ok(L.craft(inv2,kit,'lamp')==='short','no crystal, no lamp');
ok(L.craftCheck(inv2,kit,'nope')==='unknown','unknown id');
ok(L.craftCheck(inv2,kit,'chest')==='short','no shell, no chest');
// full bar: the chest needs its own slot; paying the cost can free one
const fb=L.newSlots(3);L.addTo(fb,'wood',50);L.addTo(fb,'shellIntact',1);L.addTo(fb,'stone',3);
ok(L.craftCheck(fb,L.newKit(),'chest')==='ok','paying with the shell frees a slot for the chest');
ok(L.craft(fb,L.newKit(),'chest')==='ok'&&L.countOf(fb,'chest')===1&&L.countOf(fb,'shellIntact')===0&&L.countOf(fb,'wood')===50-L.CATALOG.chest.cost.wood,'shell chest made');
const fb2=L.newSlots(2);L.addTo(fb2,'wood',50);L.addTo(fb2,'stone',50);ok(L.craftCheck(fb2,L.newKit(),'fence')==='full'&&L.craft(fb2,L.newKit(),'fence')==='full'&&L.countOf(fb2,'wood')===50,'no room for a fence: refused, nothing spent');
ok(inv2.every(q=>!q||q.n>0),'never goes negative or leaves empty stacks');
// ---- Clacker the beach crab ----
ok(L.crabMood(1)==='angry'&&L.crabMood(2)==='angry'&&L.crabMood(2.5)==='warn'&&L.crabMood(3)==='warn'&&L.crabMood(3.2)==='calm','clacks at 3 tiles, comes at you within 2');
const crb=L.newCrab();ok(crb.hp===C.CRAB_HP&&C.CRAB_HP===3,'three bonks');ok(L.hitCrab(crb)==='hit'&&L.hitCrab(crb)==='hit'&&L.hitCrab(crb)==='down'&&L.hitCrab(crb)==='none','hit, hit, down, then nothing');
ok(!L.tickCrabBack(crb,C.CRAB_BACK-1)&&crb.hp===0&&L.tickCrabBack(crb,2)&&crb.hp===C.CRAB_HP,'comes back later');
const seq=a=>{let i=0;return()=>a[i++%a.length];};
let dr=L.crabDrops(seq([0.1,0.1]));ok(dr.length===3&&dr[0].id==='meat'&&dr[1].id==='shellIntact'&&dr[2].id==='claw','lucky crab: meat, whole shell, claw');
dr=L.crabDrops(seq([0.9,0.9]));ok(dr.length===2&&dr[0].id==='meat'&&dr[1].id==='shellCracked','plain crab: meat and a cracked shell');
let whole=0,claws=0,meat=0;for(let i=0;i<4000;i++){const d=L.crabDrops();meat+=d.filter(x=>x.id==='meat').length;whole+=d.some(x=>x.id==='shellIntact');claws+=d.some(x=>x.id==='claw');}
ok(meat===4000,'always exactly 1 meat');ok(whole/4000>0.21&&whole/4000<0.29,'whole shell about 1 in 4 ('+whole/40+'%)');ok(claws/4000>0.25&&claws/4000<0.45,'claw sometimes ('+claws/40+'%)');
const bg=L.makeGrid(['~~~~~~~~~~~','~ggggggggg~','~ggggggggg~','~ggggggggg~','~ggggggggg~','~ggggggggg~','~ggggggggg~','~ggggggggg~','~~~~~D~~~~~'],0,0);
const zone=L.beachTiles(bg,3,bg.marks.D,2),zk=new Set(zone.map(k=>k.c+','+k.r));
ok(zone.length>0&&zone.every(k=>k.d>=1&&k.d<=3&&L.groundOf(bg,k.c,k.r)&&L.groundOf(bg,k.c,k.r)!=='dock'),'beach tiles are land within 3 of the sea');
ok(!zk.has('5,4'),'the middle is too far from the sea');ok(zk.has('1,1')&&zk.has('3,3'),'edges and 3 in are beach');ok(!zk.has('4,4'),'4 in is not');
ok(!zone.some(k=>Math.abs(k.c-5)+Math.abs(k.r-8)<=2),'no crabs near the dock');
// ---- building ----
const b=L.makeGrid(['~~~~~~~','~ggggg~','~ggggg~','~ggggg~','~ggggg~','~~~D~~~','~~~DB~~'],0,0);
let me=L.center(b,3,3),f=L.frontCell(b,me.x,me.z,0);ok(f.c===3&&f.r===4,'facing +z: tile below');
f=L.frontCell(b,me.x,me.z,Math.PI);ok(f.c===3&&f.r===2,'facing -z: tile above');
f=L.frontCell(b,me.x,me.z,Math.PI/2);ok(f.c===4&&f.r===3,'facing +x');f=L.frontCell(b,me.x,me.z,-Math.PI/2+0.3);ok(f.c===2&&f.r===3,'snaps to the nearest axis');
const who={x:me.x,z:me.z,rr:C.BODY},goal={c:3,r:5};
ok(L.placeCheck(b,3,2,2,who,goal,b.marks.D)==='ok','open grass ok');
ok(L.placeCheck(b,0,0,2,who,goal,b.marks.D)==='water','water');
ok(L.placeCheck(b,3,5,2,who,goal,b.marks.D)==='dock','dock');ok(L.placeCheck(b,2,4,2,who,goal,b.marks.D)==='dock','next to the dock');
L.setSolid(b,1,1,2);ok(L.isSolid(b,1,1)&&b.solid[1*7+1]===2,'full-tile blocker');ok(L.placeCheck(b,1,1,2,who,goal,b.marks.D)==='taken','taken');
ok(L.placeCheck(b,3,3,1,who,goal,b.marks.D)==='you','not on yourself');
// a full fence fills the whole tile: no squeezing between two fences side by side
L.setSolid(b,1,2,2);const mid={x:L.center(b,1,1).x,z:(L.center(b,1,1).z+L.center(b,1,2).z)/2};
ok(!L.canStand(b,mid.x+C.TILE*0.5,mid.z),'cannot stand in the seam beside a fence pair');
const lp=L.center(b,4,1);L.setSolid(b,4,1,1);ok(L.canStand(b,lp.x+C.TILE/2-C.INSET+C.BODY+0.02,lp.z+C.TILE*0.6),'a lamp keeps its margin');
L.setSolid(b,1,1,false);L.setSolid(b,1,2,false);L.setSolid(b,4,1,false);
// walling yourself in is refused
const w2=L.makeGrid(['~~~~~~~','~ggggg~','~ggggg~','~ggggg~','~~~D~~~'],0,0);me=L.center(w2,1,1);
L.setSolid(w2,2,1,2);ok(L.placeCheck(w2,1,2,2,{x:me.x,z:me.z,rr:C.BODY},{c:3,r:4},w2.marks.D)==='trap','cannot fence yourself off from the dock');
ok(L.placeCheck(w2,1,3,2,{x:me.x,z:me.z,rr:C.BODY},{c:3,r:4},w2.marks.D)==='ok','a gap is fine');
const fs2={'2,2':1,'3,2':1,'2,1':1};const lk=L.links(2,2,(c,r)=>fs2[c+','+r]);ok(lk.e&&lk.n&&!lk.s&&!lk.w,'fence links');
// real home map: the start-to-dock path survives the workbench
const H=L.makeGrid(L.MAPS.home,0,0);['T','R','W'].forEach(ch=>H.marks[ch].forEach(q=>L.setSolid(H,q.c,q.r,true)));
ok(L.path(H,H.marks['@'][0],H.marks.D.find(d=>H.marks.B.some(B=>Math.abs(d.c-B.c)+Math.abs(d.r-B.r)===1))),'start still reaches the dock');
// the real home island: the start, the bench and the walk to the dock stay crab-free
const HZ=L.makeGrid(L.MAPS.home,0,0),hz=L.beachTiles(HZ,C.CRAB_NEAR,HZ.marks.D,C.CRAB_CALM),hk=new Set(hz.map(k=>k.c+','+k.r));
ok(hz.length>40,'home has a good stretch of beach ('+hz.length+' tiles)');
const st=HZ.marks['@'][0];ok(!hk.has(st.c+','+st.r),'the start is not on the beach');ok(HZ.marks.B.every(q=>!hk.has(q.c+','+q.r)),'the workbench is not on the beach');
ok(HZ.marks.D.every(d=>hz.every(k=>Math.abs(k.c-d.c)+Math.abs(k.r-d.r)>C.CRAB_CALM)),'the dock is calm');
console.log('logic: '+n+' checks passed');

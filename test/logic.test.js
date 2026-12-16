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
  ['T','R'].forEach(ch=>(G.marks[ch]||[]).forEach(q=>L.setSolid(G,q.c,q.r,true)));
  for(const ch of ['T','R'])(G.marks[ch]||[]).forEach(q=>ok(L.spaced(G,q.c,q.r),name+' '+ch+' at '+q.c+','+q.r+' has a one-tile gap'));
  const D=G.marks.D,B=G.marks.B;ok(D&&D.length>=2&&B&&B.length===1,name+' has a dock and a mooring');
  const end=D.find(d=>Math.abs(d.c-B[0].c)+Math.abs(d.r-B[0].r)===1);ok(end,name+' mooring sits beside a dock end');
  ok(L.reachCount(G,end.c,end.r)===L.openCount(G),name+': every open tile reachable from the dock');
  if(name==='home'){ok(G.marks['@'].length===1,'start');ok(G.w*G.h>=22*18,'home is bigger');ok(G.marks.R.length>=3,'home rocks');}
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
for(let i=0;i<C.ROCK_HITS;i++){const h=L.hitRock(rk,i===0);got+=h.n;ok(h.item==='stone','stone');ok(h.spent===(i===C.ROCK_HITS-1),'spent on last hit');}
ok(got===C.ROCK_HITS+1,'one nice hit gives one extra stone');ok(L.hitRock(rk,true)===null,'spent rock gives nothing');
ok(L.refillRock(rk)&&rk.left===C.ROCK_HITS,'refill');ok(!L.refillRock(rk),'refill on full rock does nothing');
rk=L.newRock('crystal');ok(L.hitRock(rk,false).item==='crystal'&&rk.left===C.CRYSTAL_HITS-1,'crystal rock');
const ck=L.newClock();ok(L.tickClock(ck,C.DAY-1)===0&&ck.day===1,'same day');ok(L.tickClock(ck,2)===1&&ck.day===2,'next day');ok(L.tickClock(ck,C.DAY*2)===2&&ck.day===4,'two days at once');
const inv=L.newInv();L.addItem(inv,'stone',2);L.addItem(inv,'crystal',1);ok(inv.stone===2&&inv.crystal===1&&inv.wood===0,'inventory');

// ---- swing (unchanged rules) ----
const run=(s,t)=>{let ev=[];for(let i=0;i<Math.round(t/0.01);i++)ev=ev.concat(L.step(s,0.01));return ev;};
let s=L.newSwing();ok(L.press(s)==='start','start');let ev=run(s,C.IMPACT-0.05);ok(L.inWindow(s),'in window');ok(L.press(s)==='perfect','perfect');ok(!L.inWindow(s),'window closes once used');ev=run(s,0.1);ok(ev.includes('impactNice'),'nice impact');
ev=run(s,C.SWING);ok(ev.includes('restart'),'queued restart');
s=L.newSwing();L.press(s);run(s,0.03);ok(L.press(s)==='queued'&&s.mashed,'mash');run(s,C.IMPACT-0.06);ok(!L.inWindow(s)&&L.press(s)==='queued','no perfect after mash');ev=run(s,0.1);ok(ev.includes('impact')&&!ev.includes('impactNice'),'plain impact');
s=L.newSwing();L.press(s);run(s,C.IMPACT+0.04);ok(s.hit&&L.press(s)==='perfectLate','late nice');
s=L.newSwing();L.press(s);ev=run(s,C.SWING+0.02);ok(ev.includes('end')&&!ev.includes('restart')&&!s.on,'single swing ends');
// tree
const t=L.newTree();ok(L.hitTree(t,true)==='hit');ok(L.hitTree(t,false)==='hit');ok(L.hitTree(t,true)==='fell');ok(L.logsOf(t)===5,'3+2 bonus');
ok(L.lateBonus(t)&&L.logsOf(t)===6,'late bonus while falling');ok(!L.lateBonus(t),'bonus cap');
L.felled(t);ok(L.hitTree(t,true)==='none','no hit on stump');ok(!L.tickTree(t,C.REGROW-1,false));ok(!L.tickTree(t,2,true),'blocked');ok(L.tickTree(t,0.1,false)&&t.state==='up'&&t.hits===0,'regrow');
console.log('logic: '+n+' checks passed');

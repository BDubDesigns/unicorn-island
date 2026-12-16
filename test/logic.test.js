const assert=require('assert'),vm=require('vm');
const src=require('./extract')(process.argv[2],'logic');
const ctx={module:{exports:{}}};vm.createContext(ctx);vm.runInContext(src,ctx);const L=ctx.module.exports,C=L.C;
let n=0;const ok=(c,m)=>{assert(c,m);n++;};
// joystick
let v=L.joyVec(0,0);ok(v.m===0,'zero');v=L.joyVec(200,0);ok(Math.abs(v.m-1)<1e-9&&v.kx===C.JOY_R,'clamp');v=L.joyVec(3,0);ok(v.m===0,'deadzone');
// walking: circle + dock box, slide along coast
const areas=[{t:'c',x:0,z:0,r:10},{t:'b',x0:-1,x1:1,z0:-15,z1:-9}];
ok(L.walkable(0,-14,areas),'dock walkable');ok(!L.walkable(5,-14,areas),'water');
let p=L.slide(9.9,0,10.5,0.5,areas);ok(L.walkable(p[0],p[1],areas)&&p[1]>0,'slides along coast');
p=L.slide(0,-14.9,0,-15.5,areas);ok(p[1]>=-15,'stops at dock end');
p=L.pushOut(0.1,0,[{x:0,z:0,r:1}]);ok(Math.abs(Math.hypot(p[0],p[1])-1)<1e-9,'pushout');
// swing: a press at impact is nice; mashing early spoils it
const run=(s,t)=>{let ev=[];for(let i=0;i<Math.round(t/0.01);i++)ev=ev.concat(L.step(s,0.01));return ev;};
let s=L.newSwing();ok(L.press(s)==='start','start');let ev=run(s,C.IMPACT-0.05);ok(L.press(s)==='perfect','perfect');ev=run(s,0.1);ok(ev.includes('impactNice'),'nice impact');
ev=run(s,C.SWING);ok(ev.includes('restart'),'queued restart');
s=L.newSwing();L.press(s);run(s,0.03);ok(L.press(s)==='queued'&&s.mashed,'mash');run(s,C.IMPACT-0.06);ok(L.press(s)==='queued','no perfect after mash');ev=run(s,0.1);ok(ev.includes('impact')&&!ev.includes('impactNice'),'plain impact');
s=L.newSwing();L.press(s);run(s,C.IMPACT+0.04);ok(s.hit&&L.press(s)==='perfectLate','late nice');
s=L.newSwing();L.press(s);ev=run(s,C.SWING+0.02);ok(ev.includes('end')&&!ev.includes('restart')&&!s.on,'single swing ends');
// tree
const t=L.newTree();ok(L.hitTree(t,true)==='hit');ok(L.hitTree(t,false)==='hit');ok(L.hitTree(t,true)==='fell');ok(L.logsOf(t)===5,'3+2 bonus');
ok(L.lateBonus(t)&&L.logsOf(t)===6,'late bonus while falling');ok(!L.lateBonus(t),'bonus cap');
L.felled(t);ok(L.hitTree(t,true)==='none','no hit on stump');ok(!L.tickTree(t,C.REGROW-1,false));ok(!L.tickTree(t,2,true),'blocked');ok(L.tickTree(t,0.1,false)&&t.state==='up'&&t.hits===0,'regrow');
console.log('logic: '+n+' checks passed');

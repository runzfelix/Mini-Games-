import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game33', number: 33, name: 'Car Drift Race', objective: 'Drifte durch die Kurve und booste über die Ziellinie.', mechanic: 'race', controls: 'Ziehen zum Lenken · Tippen für Drift-Boost', accent: '#ff864f', physics: { controlSpeed: 9, timingSpeed: 5.2, hitRadius: 0.16, hitValue: 15, actionCooldown: 0.36, passiveRate: 2.1, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.5 }, ai: { accuracy: 0.65, reaction: 420 },
  createState(round = 0) { return createBaseState(round, { cars:[{x:.08,lane:.5,speed:.2},{x:.08,lane:.5,speed:.2}],drift:[0,0], scene: "car drift race", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 10);
    for(let i=0;i<2;i++){const c=n.cars[i];c.speed=clamp(c.speed+(n.justPrimary[i]?.16:dt*.04),.08,.8);c.lane=clamp(c.lane+(n.inputs[i].y-.5)*dt,.08,.92);c.x=(c.x+c.speed*dt)%1;if(n.justPrimary[i]&&Math.abs(n.inputs[i].y-.5)>.2){n.drift[i]++;addProgress(n,i,4);}else n.drift[i]=0;}n.objects=n.cars.map((c,i)=>entity(c.x,c.lane,'drift-car',.05,i));
    return n;
  },
  botInput(s, t) { return {x:.7,y:.5+Math.sin(t/700)*.14,primary:t%750<90}; }
};

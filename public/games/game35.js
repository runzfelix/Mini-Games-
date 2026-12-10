import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game35', number: 35, name: 'Bumper Cars', objective: 'Drifte über das Eis und ramme die Gegenseite.', mechanic: 'duel', controls: 'Ziehen zum Lenken · Tippen für Turbo-Ramme', accent: '#45eaff', physics: { controlSpeed: 8, timingSpeed: 3.2, hitRadius: 0.25, hitValue: 19, actionCooldown: 0.58, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.9 }, ai: { accuracy: 0.63, reaction: 490 },
  createState(round = 0) { return createBaseState(round, { cars:[{x:.2,y:.5,vx:0,vy:0},{x:.8,y:.5,vx:0,vy:0}],ram:[0,0], scene: "bumper cars", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 5);
    for(let i=0;i<2;i++){const c=n.cars[i],o=n.cars[1-i];c.vx+=(n.inputs[i].x-c.x)*dt*.5;c.vy+=(n.inputs[i].y-c.y)*dt*.5;if(n.justPrimary[i]){n.ram[i]=.4;c.vx+=i?-.4:.4;}c.x=clamp(c.x+c.vx*dt,.03,.97);c.y=clamp(c.y+c.vy*dt,.05,.95);if(distance(c,o)<.1&&n.ram[i]){addProgress(n,i,9);o.vx+=i?-.3:.3;}n.ram[i]=Math.max(0,n.ram[i]-dt);}n.objects=n.cars.map((c,i)=>entity(c.x,c.y,'bumper-car',.05,i));
    return n;
  },
  botInput(s, t) { return {x:.8,y:.5,primary:distance(s.actors[1],s.actors[0])<.18&&t%850<120}; }
};

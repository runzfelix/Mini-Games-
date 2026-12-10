import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game43', number: 43, name: 'Gravity Flip', objective: 'Wechsle die Schwerkraft und flitze durch die Hindernisse.', mechanic: 'dodge', controls: 'Ziehen zum Wechseln · Tippen für Gravity Flip', accent: '#a77aff', physics: { controlSpeed: 9.5, timingSpeed: 4.2, hitRadius: 0.15, hitValue: 12, actionCooldown: 0.43, passiveRate: 6.8, penaltyRate: 20, safeRadius: 0.15, dangerSpeed: 1.5 }, ai: { accuracy: 0.64, reaction: 440 },
  createState(round = 0) { return createBaseState(round, { gravity:[1,1],orbs:[{x:.25,y:.5,vy:0},{x:.75,y:.5,vy:0}],gates:[.35,.65], scene: "gravity flip", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 6);
    for(let i=0;i<2;i++){const o=n.orbs[i];if(n.justPrimary[i])n.gravity[i]*=-1;o.vy+=n.gravity[i]*.6*dt;o.y+=o.vy*dt;if(Math.abs(o.y-n.gates[i])<.13)addProgress(n,i,dt*6);else addProgress(n,i,-dt);if(o.y<.05||o.y>.95){o.y=.5;o.vy=0;}}n.objects=n.orbs.map((o,i)=>entity(o.x,o.y,n.gravity[i]>0?'gravity-orb':'flipped-orb',.04,i));
    return n;
  },
  botInput(s, t) { return {x:.7,y:s.gates[1],primary:t%1600<100}; }
};

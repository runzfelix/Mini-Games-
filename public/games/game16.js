import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game16', number: 16, name: 'Memory Matrix', objective: 'Merke dir das Neon-Ziel und tippe schneller als die Gegenseite.', mechanic: 'memory', controls: 'Ziel merken · Antippen, sobald es erscheint', accent: '#55ffe0', physics: { controlSpeed: 5, timingSpeed: 3.2, hitRadius: 0.12, hitValue: 20, actionCooldown: 0.62, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.7 }, ai: { accuracy: 0.57, reaction: 690 },
  createState(round = 0) { return createBaseState(round, { memory:{x:.35,y:.4},shown:1,stage:0, scene: "memory matrix", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 7);
    for(let i=0;i<2;i++)if(n.justPrimary[i]){if(n.elapsed>n.shown&&distance(n.inputs[i],n.memory)<.12){addProgress(n,i,17);n.stage++;n.memory={x:.12+((n.stage*37+n.round*13)%76)/100,y:.12+((n.stage*23+n.round*19)%76)/100};n.shown=n.elapsed+1;}else if(n.elapsed>n.shown)addProgress(n,i,-3);}n.objects=n.elapsed<n.shown?[entity(n.memory.x,n.memory.y,'memory-flash',.07),entity(.5,.5,'memory-grid',.35)]:[];
    return n;
  },
  botInput(s, t) { return {x:s.memory.x,y:s.memory.y,primary:s.elapsed>s.shown&&t%650<120}; }
};

import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game30', number: 30, name: 'Darts 101', objective: 'Triff die rotierenden Triple-Felder für den größten Score.', mechanic: 'precision', controls: 'Zielen · Tippen zum Werfen', accent: '#ff596e', physics: { controlSpeed: 6.4, timingSpeed: 4.9, hitRadius: 0.11, hitValue: 25, actionCooldown: 0.61, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.7 }, ai: { accuracy: 0.62, reaction: 490 },
  createState(round = 0) { return createBaseState(round, { darts:[[],[]],bullseye:{x:.5,y:.5}, scene: "darts 101", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 7);
    for(let i=0;i<2;i++)if(n.justPrimary[i]){const d=distance(n.inputs[i],n.bullseye);n.darts[i].push({...n.inputs[i]});if(n.darts[i].length>12)n.darts[i].shift();addProgress(n,i,Math.max(0,1-d/.42)*18);}n.objects=[entity(.5,.5,'dartboard',.28),...n.darts.flatMap((a,i)=>a.map(p=>entity(p.x,p.y,'dart',.018,i)))];
    return n;
  },
  botInput(s, t) { return {x:s.bullseye.x,y:s.bullseye.y,primary:t%700<120}; }
};

import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game03', number: 3, name: 'Knife Hit', objective: 'Triff die rotierende Scheibe im richtigen Moment.', mechanic: 'timing', controls: 'Tippen, wenn der Ring aufblitzt', accent: '#ff4fbc', physics: { controlSpeed: 4, timingSpeed: 4.7, hitRadius: 0.17, hitValue: 17, actionCooldown: 0.42, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.9 }, ai: { accuracy: 0.7, reaction: 380 },
  createState(round = 0) { return createBaseState(round, { wheel:0,knifeCount:[0,0], scene: "knife hit", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 8);
    n.wheel+=dt*2;for(let i=0;i<2;i++)if(n.justPrimary[i]){const q=1-Math.abs(Math.sin(n.elapsed*2.7+i*.22));if(q>.88){addProgress(n,i,17);n.knifeCount[i]++;}else addProgress(n,i,-2);}n.objects=[entity(.5,.5,'knife-wheel',.14),entity(.5+Math.cos(n.wheel)*.2,.5+Math.sin(n.wheel)*.2,'knife',.025)];
    return n;
  },
  botInput(s, t) { return {x:.5,y:.5,primary:Math.sin(t/350+s.round)>.88}; }
};

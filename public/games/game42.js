import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game42', number: 42, name: 'Submarine Sonar', objective: 'Ort den Gegner per Ping und feuere den Torpedo.', mechanic: 'precision', controls: 'Ziehen zum Scannen · Tippen zum Torpedo', accent: '#3dffc6', physics: { controlSpeed: 5, timingSpeed: 2.7, hitRadius: 0.12, hitValue: 25, actionCooldown: 0.72, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.9 }, ai: { accuracy: 0.58, reaction: 590 },
  createState(round = 0) { return createBaseState(round, { sonar:{x:.6,y:.4,phase:0},torpedoes:[], scene: "submarine sonar", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 5);
    n.sonar.phase+=dt*1.4;n.sonar.x=.5+Math.sin(n.sonar.phase)*.28;n.sonar.y=.5+Math.cos(n.sonar.phase*.7)*.25;for(let i=0;i<2;i++)if(n.justPrimary[i]){const d=distance(n.inputs[i],n.sonar);if(d<.18){addProgress(n,i,18);n.torpedoes.push({...n.sonar});if(n.torpedoes.length>8)n.torpedoes.shift();}else addProgress(n,i,Math.max(0,5-d*18));}n.objects=[entity(n.sonar.x,n.sonar.y,'sonar-contact',.04),...n.torpedoes.map(t=>entity(t.x,t.y,'torpedo',.02))];
    return n;
  },
  botInput(s, t) { return {x:s.sonar.x,y:s.sonar.y,primary:t%900<100}; }
};

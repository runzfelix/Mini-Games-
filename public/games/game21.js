import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game21', number: 21, name: 'Tug of War', objective: 'Zieh im Rhythmus – perfekte Trefferzone gibt Extra-Zug.', mechanic: 'tug', controls: 'Abwechselnde Taps für maximale Zugkraft', accent: '#ffb347', physics: { controlSpeed: 4, timingSpeed: 6.1, hitRadius: 0.14, hitValue: 16, actionCooldown: 0.31, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1 }, ai: { accuracy: 0.67, reaction: 350 },
  createState(round = 0) { return createBaseState(round, { pull:[0,0],lastSide:[-1,-1], scene: "tug of war", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 5);
    for(let i=0;i<2;i++)if(n.justPrimary[i]){const side=n.inputs[i].x>.5?1:0;if(side!==n.lastSide[i]){n.pull[i]++;n.lastSide[i]=side;addProgress(n,i,4);}else{n.pull[i]=Math.max(0,n.pull[i]-1);addProgress(n,i,-1);}}n.objects=[entity(clamp(.5+(n.pull[0]-n.pull[1])*.015,.1,.9),.5,'tug-rope',.3)];
    return n;
  },
  botInput(s, t) { return {x:t%400<200?.3:.7,y:.5,primary:t%400<85}; }
};

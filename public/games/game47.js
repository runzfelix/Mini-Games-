import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game47', number: 47, name: 'Simon Says Cyber', objective: 'Wiederhole die immer längere Farb- und Tonfolge.', mechanic: 'sequence', controls: 'Farbfelder in der gezeigten Reihenfolge tippen', accent: '#ff69cf', physics: { controlSpeed: 5.4, timingSpeed: 3.4, hitRadius: 0.12, hitValue: 19, actionCooldown: 0.52, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.8 }, ai: { accuracy: 0.6, reaction: 540 },
  createState(round = 0) { return createBaseState(round, { sequence:[0,1,2],step:[0,0],displayUntil:1, scene: "simon says cyber", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 10);
    for(let i=0;i<2;i++)if(n.justPrimary[i]){const c=clamp(Math.floor(n.inputs[i].x*3),0,2);if(n.elapsed<n.displayUntil)addProgress(n,i,-1);else if(c===n.sequence[n.step[i]]){n.step[i]++;if(n.step[i]===n.sequence.length){addProgress(n,i,17);n.sequence=Array.from({length:3},(_,k)=>(k+n.round+n.step[i])%3);n.step[i]=0;n.displayUntil=n.elapsed+.8;}}else{n.step[i]=0;addProgress(n,i,-4);}}n.objects=n.sequence.map((c,k)=>entity(.3+k*.2,.5,['simon-blue','simon-red','simon-yellow'][c],n.elapsed<n.displayUntil?.04:.02));
    return n;
  },
  botInput(s, t) { const c=s.sequence[s.step[1]];return {x:(c+.5)/3,y:.5,primary:s.elapsed>s.displayUntil&&t%550<90}; }
};

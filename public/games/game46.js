import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game46', number: 46, name: 'Hammer Throw', objective: 'Lade Rotation auf und wirf im perfekten Winkel.', mechanic: 'timing', controls: 'Im Kreis ziehen · tippen beim grünen Winkel', accent: '#ff8b53', physics: { controlSpeed: 5.1, timingSpeed: 5.3, hitRadius: 0.15, hitValue: 22, actionCooldown: 0.6, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.1 }, ai: { accuracy: 0.62, reaction: 500 },
  createState(round = 0) { return createBaseState(round, { hammer:[0,0],angle:[0,0],release:[0,0], scene: "hammer throw", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 9);
    for(let i=0;i<2;i++){n.angle[i]=(n.angle[i]+dt*(2+Math.abs(n.inputs[i].x-.5)*3))%(Math.PI*2);if(n.justPrimary[i]){const q=1-Math.abs(Math.sin(n.angle[i]));n.release[i]=q;addProgress(n,i,q*20);}}n.objects=n.angle.map((a,i)=>entity(i?.75:.25,.5,'hammer',.06,i));
    return n;
  },
  botInput(s, t) { return {x:.7,y:.5,primary:Math.abs(Math.sin(s.angle[1]))<.15}; }
};

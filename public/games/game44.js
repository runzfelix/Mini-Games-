import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game44', number: 44, name: 'Safe Cracker', objective: 'Knacke die Zahlenfolge mit vibrierendem Feedback.', mechanic: 'sequence', controls: 'Ziffernkreis einstellen · tippen zum Bestätigen', accent: '#ffcf55', physics: { controlSpeed: 4.6, timingSpeed: 2.6, hitRadius: 0.115, hitValue: 26, actionCooldown: 0.81, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.5 }, ai: { accuracy: 0.57, reaction: 660 },
  createState(round = 0) { return createBaseState(round, { dial:[0,0],code:[3,7,2],stage:[0,0], scene: "safe cracker", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 7);
    for(let i=0;i<2;i++)if(n.justPrimary[i]){const d=clamp(Math.floor(n.inputs[i].x*10),0,9);n.dial[i]=d;if(d===n.code[n.stage[i]%3]){n.stage[i]++;addProgress(n,i,8);if(n.stage[i]===3){addProgress(n,i,18);n.stage[i]=0;}}else{n.stage[i]=0;addProgress(n,i,-3);}}n.objects=[entity(.5,.5,'safe-dial',.2),...n.dial.map((d,i)=>entity(i?.72:.28,.5,'dial-mark',.025,i))];
    return n;
  },
  botInput(s, t) { const d=s.code[s.stage[1]%3];return {x:(d+.5)/10,y:.5,primary:t%600<100}; }
};

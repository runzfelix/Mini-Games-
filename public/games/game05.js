import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game05', number: 5, name: 'Quick Draw Duel', objective: 'Zieh erst beim Signal – Finten kosten Zeit.', mechanic: 'timing', controls: 'Nur beim grünen Signal tippen', accent: '#ffb547', physics: { controlSpeed: 4, timingSpeed: 2.8, hitRadius: 0.15, hitValue: 24, actionCooldown: 0.7, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.6 }, ai: { accuracy: 0.72, reaction: 390 },
  createState(round = 0) { return createBaseState(round, { signalAt:1.1,drawn:[false,false],falseStarts:[0,0], scene: "quick draw duel", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 10);
    const phase=n.elapsed%3.2,ready=phase>n.signalAt&&phase<n.signalAt+.4;for(let i=0;i<2;i++)if(n.justPrimary[i]){if(ready&&!n.drawn[i]){addProgress(n,i,18);n.drawn[i]=true;}else if(!n.drawn[i]){n.falseStarts[i]++;addProgress(n,i,-5);}}if(phase<dt){n.drawn=[false,false];n.signalAt=.8+(Math.floor(n.elapsed*2)%10)/10;}n.objects=[entity(.5,.5,ready?'green-signal':'red-signal',ready?.08:.04)];
    return n;
  },
  botInput(s, t) { return {x:.5,y:.5,primary:t%3200>1100&&t%3200<1280}; }
};

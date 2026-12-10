import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game38', number: 38, name: 'Rock Paper Scissors Pro', objective: 'Lies den Psycho-Timer und kontere die Wahl deines Gegners.', mechanic: 'choice', controls: 'Position wählen: links / mitte / rechts · tippen', accent: '#72fff1', physics: { controlSpeed: 7, timingSpeed: 2.8, hitRadius: 0.17, hitValue: 20, actionCooldown: 0.54, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.7 }, ai: { accuracy: 0.59, reaction: 550 },
  createState(round = 0) { return createBaseState(round, { choices:[-1,-1],wins:[0,0], scene: "rock paper scissors pro", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 8);
    for(let i=0;i<2;i++)if(n.justPrimary[i]){const c=clamp(Math.floor(n.inputs[i].x*3),0,2);n.choices[i]=c;if(n.choices[1-i]>=0){const d=(c-n.choices[1-i]+3)%3;if(d===1)addProgress(n,i,12);else if(d===2)addProgress(n,1-i,12);n.choices=[-1,-1];}}n.objects=n.choices.map((c,i)=>entity(i?.72:.28,.5,c<0?'hidden-choice':['rock','paper','scissors'][c],.06,i));
    return n;
  },
  botInput(s, t) { return {x:((s.round+1)%3+.5)/3,y:.5,primary:t%650<100}; }
};

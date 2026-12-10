import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game13', number: 13, name: 'Sword Clash', objective: 'Lies den Angriff, blocke und kontere.', mechanic: 'combat', controls: 'Ziehen zur Position · Tippen Angriff · Zweittaste Block', accent: '#d66cff', physics: { controlSpeed: 8, timingSpeed: 4.8, hitRadius: 0.21, hitValue: 20, actionCooldown: 0.6, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.8 }, ai: { accuracy: 0.68, reaction: 400 },
  createState(round = 0) { return createBaseState(round, { stamina:[1,1],guard:[0,0],combo:[0,0], scene: "sword clash", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 11);
    for(let i=0;i<2;i++){if(n.justSecondary[i]){n.guard[i]=.4;n.stamina[i]=Math.max(0,n.stamina[i]-.12);}n.guard[i]=Math.max(0,n.guard[i]-dt);if(n.justPrimary[i]&&distance(n.actors[i],n.actors[1-i])<.3&&n.stamina[i]>.2){addProgress(n,i,n.guard[1-i]?2:12);n.combo[i]++;n.stamina[i]-=.2;}n.stamina[i]=Math.min(1,n.stamina[i]+dt*.1);}n.objects=n.actors.map((a,i)=>entity(a.x,a.y,n.guard[i]?'block':'swordsman',.05,i));
    return n;
  },
  botInput(s, t) { return {x:.65,y:.5,primary:distance(s.actors[1],s.actors[0])<.3&&t%500<110,secondary:t%1800<160}; }
};

import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game18', number: 18, name: 'Boxing Ring', objective: 'Weiche aus, manage deine Ausdauer und lande Jabs.', mechanic: 'boxing', controls: 'Ziehen zum Ausweichen · Tippen Jab · Zweittaste Uppercut', accent: '#ff5673', physics: { controlSpeed: 8, timingSpeed: 4.2, hitRadius: 0.22, hitValue: 17, actionCooldown: 0.52, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1 }, ai: { accuracy: 0.67, reaction: 410 },
  createState(round = 0) { return createBaseState(round, { stamina:[1,1],guard:[0,0], scene: "boxing ring", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 9);
    for(let i=0;i<2;i++){if(n.justSecondary[i])n.guard[i]=.35;n.guard[i]=Math.max(0,n.guard[i]-dt);if(n.justPrimary[i]&&n.stamina[i]>.1){if(distance(n.actors[i],n.actors[1-i])<.3)addProgress(n,i,n.guard[1-i]?2:(n.inputs[i].y<.45?13:8));n.stamina[i]-=.12;}n.stamina[i]=Math.min(1,n.stamina[i]+dt*.12);}n.objects=n.actors.map((a,i)=>entity(a.x,a.y,n.guard[i]?'boxing-block':'boxer',.05,i));
    return n;
  },
  botInput(s, t) { return {x:.65,y:.5,primary:distance(s.actors[1],s.actors[0])<.28&&t%500<100,secondary:t%1900<150}; }
};

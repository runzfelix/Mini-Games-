import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game06', number: 6, name: 'Neon Sumo', objective: 'Bleib außerhalb der Gefahrenzone und dräng zurück.', mechanic: 'dodge', controls: 'Ziehen zum Ausweichen · Tippen zum Schubsen', accent: '#f8579c', physics: { controlSpeed: 6.2, timingSpeed: 3.8, hitRadius: 0.18, hitValue: 11, actionCooldown: 0.8, passiveRate: 6.2, penaltyRate: 15, safeRadius: 0.16, dangerSpeed: 0.9 }, ai: { accuracy: 0.62, reaction: 460 },
  createState(round = 0) { return createBaseState(round, { shove:[0,0],stamina:[1,1], scene: "neon sumo", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 11);
    for(let i=0;i<2;i++){if(n.justPrimary[i]&&n.stamina[i]>.15){n.shove[i]=.45;n.stamina[i]-=.2;}n.shove[i]=Math.max(0,n.shove[i]-dt*1.7);const a=n.actors[i],o=n.actors[1-i];if(distance(a,o)<.14&&n.shove[i]>.1)o.x=clamp(o.x+(i?1:-1)*n.shove[i]*dt,0,1);n.stamina[i]=Math.min(1,n.stamina[i]+dt*.1);if(o.x<.04||o.x>.96)addProgress(n,i,dt*8);}n.objects=n.actors.map(a=>entity(a.x,a.y,'sumo',.055));
    return n;
  },
  botInput(s, t) { return {x:.2,y:.5,primary:s.actors[0].x>.55&&t%600<140}; }
};

import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game11', number: 11, name: 'Tron Lightcycles', objective: 'Fahre im sicheren Korridor, ohne die Lichtspur zu kreuzen.', mechanic: 'dodge', controls: 'Ziehen zum Lenken · Tippen für Turbo', accent: '#29f7ff', physics: { controlSpeed: 7, timingSpeed: 3.5, hitRadius: 0.18, hitValue: 12, actionCooldown: 1.1, passiveRate: 6.8, penaltyRate: 21, safeRadius: 0.14, dangerSpeed: 0.7 }, ai: { accuracy: 0.65, reaction: 470 },
  createState(round = 0) { return createBaseState(round, { trails:[[],[]],boost:[1,1], scene: "tron lightcycles", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 9);
    for(let i=0;i<2;i++){const trail=n.trails[i];if(n.justPrimary[i]){n.actors[i].x=clamp(n.actors[i].x+(i?-.12:.12),.03,.97);n.boost[i]=Math.max(0,n.boost[i]-.2);}n.boost[i]=Math.min(1,n.boost[i]+dt*.08);trail.push({...n.actors[i]});if(trail.length>24)trail.shift();for(const p of trail.slice(0,-2))if(distance(p,n.actors[1-i])<.04)addProgress(n,1-i,4);}n.objects=n.trails.flatMap((t,i)=>t.map(p=>entity(p.x,p.y,'light-trail',.012,i)));
    return n;
  },
  botInput(s, t) { return {x:.65,y:.45+Math.sin(t/800)*.2,primary:t%3200<120}; }
};

import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game45', number: 45, name: 'Curling Ice', objective: 'Schieb den Stein präzise ins Zentrum des Hauses.', mechanic: 'aim', controls: 'Ziehen für Richtung & Kraft · tippen zum Schieben', accent: '#70d9ff', physics: { controlSpeed: 5.7, timingSpeed: 2.1, hitRadius: 0.13, hitValue: 25, actionCooldown: 0.77, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.55 }, ai: { accuracy: 0.6, reaction: 630 },
  createState(round = 0) { return createBaseState(round, { stones:[],house:{x:.82,y:.5}, scene: "curling ice", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 8);
    n.stones=n.stones.map(s=>({...s,x:s.x+s.vx*dt,y:s.y+s.vy*dt,vx:s.vx*.985,vy:s.vy*.985})).filter(s=>Math.hypot(s.vx,s.vy)>.006);for(let i=0;i<2;i++)if(n.justPrimary[i])n.stones.push({x:.12,y:.5,vx:.35+(n.inputs[i].x-.5)*.8,vy:(n.inputs[i].y-.5)*.5,owner:i});for(const s of n.stones)if(distance(s,n.house)<.1){addProgress(n,s.owner,7);s.vx*=.3;s.vy*=.3;}n.objects=[entity(n.house.x,n.house.y,'curling-house',.1),...n.stones.map(s=>entity(s.x,s.y,'stone',.035,s.owner))];
    return n;
  },
  botInput(s, t) { return {x:.68,y:.5,primary:t%800<120}; }
};

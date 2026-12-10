import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game40', number: 40, name: 'Ninja Shuriken', objective: 'Wirf auf den Gegner und wehre seine Sterne ab.', mechanic: 'throw', controls: 'Zielen und tippen zum Wurf · Zweittaste zum Abwehren', accent: '#e760ff', physics: { controlSpeed: 8.6, timingSpeed: 4.1, hitRadius: 0.17, hitValue: 18, actionCooldown: 0.49, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.3 }, ai: { accuracy: 0.67, reaction: 410 },
  createState(round = 0) { return createBaseState(round, { shuriken:[],guards:[0,0], scene: "ninja shuriken", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 10);
    n.shuriken=n.shuriken.map(s=>({...s,x:s.x+s.vx*dt,y:s.y+s.vy*dt,t:s.t-dt})).filter(s=>s.t>0);for(let i=0;i<2;i++)if(n.justPrimary[i])n.shuriken.push({x:n.actors[i].x,y:n.actors[i].y,vx:i?-.8:.8,vy:(n.inputs[i].y-n.actors[i].y)*.6,t:1,owner:i});for(const s of n.shuriken)if(Math.abs(s.x-n.actors[1-s.owner].x)<.06){if(n.justSecondary[1-s.owner])n.guards[1-s.owner]++;else addProgress(n,s.owner,13);s.t=0;}n.objects=n.shuriken.map(s=>entity(s.x,s.y,'shuriken',.03));
    return n;
  },
  botInput(s, t) { return {x:.72,y:s.actors[0].y,primary:t%650<120,secondary:t%1700<150}; }
};

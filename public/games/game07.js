import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game07', number: 7, name: 'Cyber Archery', objective: 'Spanne den Bogen und triff das bewegte Ziel.', mechanic: 'aim', controls: 'Ziehen zum Anvisieren · Tippen zum Freigeben', accent: '#54d8ff', physics: { controlSpeed: 7.5, timingSpeed: 2.9, hitRadius: 0.14, hitValue: 23, actionCooldown: 0.68, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.3 }, ai: { accuracy: 0.59, reaction: 560 },
  createState(round = 0) { return createBaseState(round, { arrows:[],wind:.1, scene: "cyber archery", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 5);
    n.wind=Math.sin(n.elapsed)*.15;n.arrows=n.arrows??[];n.arrows=n.arrows.map(a=>({...a,x:a.x+a.vx*dt,y:a.y+a.vy*dt,t:a.t-dt})).filter(a=>a.t>0);for(let i=0;i<2;i++)if(n.justPrimary[i]){const a=n.actors[i];n.arrows.push({x:a.x,y:a.y,vx:i?-.65:.65,vy:(n.inputs[i].y-a.y)*.8+n.wind,t:1.4,owner:i});}for(const a of n.arrows)if(Math.abs(a.x-n.actors[1-(a.owner)].x)<.06&&Math.abs(a.y-n.actors[1-a.owner].y)<.1){addProgress(n,a.owner,15);a.t=0;}n.objects=n.arrows.map(a=>entity(a.x,a.y,'arrow',.025));
    return n;
  },
  botInput(s, t) { return {x:.78,y:s.actors[0].y,primary:t%800<150}; }
};

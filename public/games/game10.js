import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game10', number: 10, name: 'Space Dogfight', objective: 'Nutze die Stern-Gravitation und feuere im Vorbeiflug.', mechanic: 'duel', controls: 'Ziehen zum Steuern · Tippen zum Feuern', accent: '#7884ff', physics: { controlSpeed: 8.5, timingSpeed: 3.5, hitRadius: 0.25, hitValue: 17, actionCooldown: 0.5, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.1 }, ai: { accuracy: 0.66, reaction: 440 },
  createState(round = 0) { return createBaseState(round, { shots:[],energy:[1,1],enemy:{x:.5,y:.5,vx:.1,vy:.1}, scene: "space dogfight", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 8);
    n.enemy.x=clamp(n.enemy.x+Math.sin(n.elapsed)*dt*.3,.25,.75);n.enemy.y=clamp(n.enemy.y+Math.cos(n.elapsed*1.7)*dt*.2,.1,.9);n.shots=n.shots??[];n.shots=n.shots.map(s=>({...s,x:s.x+s.vx*dt,t:s.t-dt})).filter(s=>s.t>0);for(let i=0;i<2;i++)if(n.justPrimary[i])n.shots.push({x:n.actors[i].x,y:n.actors[i].y,vx:i?-.8:.8,t:1,owner:i});for(const s of n.shots)if(Math.abs(s.x-n.enemy.x)<.04&&Math.abs(s.y-n.enemy.y)<.08){addProgress(n,s.owner,14);s.t=0;}n.objects=[entity(n.enemy.x,n.enemy.y,'enemy-ship',.05),...n.shots.map(s=>entity(s.x,s.y,'laser',.018))];
    return n;
  },
  botInput(s, t) { return {x:.78,y:s.enemy.y,primary:t%600<140}; }
};

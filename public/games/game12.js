import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game12', number: 12, name: 'Basketball Shootout', objective: 'Wirf in den beweglichen Korb – Distanz und Timing zählen.', mechanic: 'aim', controls: 'Ziehen für den Wurfwinkel · Tippen zum Wurf', accent: '#ff9e43', physics: { controlSpeed: 6.6, timingSpeed: 4.3, hitRadius: 0.13, hitValue: 23, actionCooldown: 0.55, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.6 }, ai: { accuracy: 0.63, reaction: 480 },
  createState(round = 0) { return createBaseState(round, { ball:{x:.5,y:.72,vx:0,vy:0},hoops:[.3,.7], scene: "basketball shootout", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 10);
    let b=n.ball;b.vy+=.5*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;if(n.justPrimary.some(Boolean)){for(let i=0;i<2;i++)if(n.justPrimary[i]){b={x:n.actors[i].x,y:.78,vx:(n.hoops[i]-n.actors[i].x)*.6,vy:-.8};n.ball=b;}}for(let i=0;i<2;i++)if(Math.abs(b.x-n.hoops[i])<.06&&b.y<.3&&b.vy>0){addProgress(n,i,15);n.ball={x:.5,y:.72,vx:0,vy:0};}if(b.y>1)n.ball={x:.5,y:.72,vx:0,vy:0};n.objects=[entity(n.ball.x,n.ball.y,'basketball',.03),...n.hoops.map(x=>entity(x,.25,'hoop',.06))];
    return n;
  },
  botInput(s, t) { return {x:s.hoops[1],y:.3,primary:t%750<130}; }
};

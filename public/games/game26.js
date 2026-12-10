import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game26', number: 26, name: 'Rocket Landing', objective: 'Balanciere den Schub und lande sanft auf der Plattform.', mechanic: 'balance', controls: 'Ziehen zum Steuern · Halten für Schub', accent: '#55c8ff', physics: { controlSpeed: 5.2, timingSpeed: 2.7, hitRadius: 0.13, hitValue: 9, actionCooldown: 0.7, passiveRate: 7.4, penaltyRate: 20, safeRadius: 0.15, dangerSpeed: 0.6 }, ai: { accuracy: 0.62, reaction: 520 },
  createState(round = 0) { return createBaseState(round, { rockets:[{x:.3,y:.2,vx:0,vy:0},{x:.7,y:.2,vx:0,vy:0}],fuel:[1,1], scene: "rocket landing", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 10);
    for(let i=0;i<2;i++){const r=n.rockets[i];if(n.inputs[i].y<.42&&n.fuel[i]>0){r.vy-=.55*dt;n.fuel[i]-=dt*.1;}r.vy+=.42*dt;r.vx+=(n.inputs[i].x-.5)*dt*.3;r.x=clamp(r.x+r.vx*dt,.02,.98);r.y=clamp(r.y+r.vy*dt,.03,.98);if(n.justPrimary[i]){r.vx*=.5;r.vy*=.5;}if(r.y>.82&&Math.abs(r.vx)<.12&&r.vy<.2)addProgress(n,i,dt*5);if(r.y>.97){n.rockets[i]={x:i?.7:.3,y:.2,vx:0,vy:0};addProgress(n,i,-8);}}n.objects=[...n.rockets.map((r,i)=>entity(r.x,r.y,'rocket',.05,i)),entity(.5,.86,'landing-pad',.12)];
    return n;
  },
  botInput(s, t) { return {x:.5,y:.38,primary:t%1800<90}; }
};

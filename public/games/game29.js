import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game29', number: 29, name: 'Golf Putt', objective: 'Lies den Winkel, umspiel Hindernisse und putte ein.', mechanic: 'aim', controls: 'Ziehen für Richtung und Kraft · Tippen zum Putt', accent: '#80ff89', physics: { controlSpeed: 6.1, timingSpeed: 2.2, hitRadius: 0.125, hitValue: 25, actionCooldown: 0.75, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.6 }, ai: { accuracy: 0.57, reaction: 650 },
  createState(round = 0) { return createBaseState(round, { ball:{x:.5,y:.5,vx:0,vy:0},hole:{x:.82,y:.5},strokes:[0,0], scene: "golf putt", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 6);
    const b=n.ball;if(n.justPrimary.some(Boolean)){for(let i=0;i<2;i++)if(n.justPrimary[i]){b.vx=(n.inputs[i].x-b.x)*.8;b.vy=(n.inputs[i].y-b.y)*.8;n.strokes[i]++;}}b.x=clamp(b.x+b.vx*dt,.02,.98);b.y=clamp(b.y+b.vy*dt,.02,.98);b.vx*=.96;b.vy*=.96;if(distance(b,n.hole)<.05&&Math.hypot(b.vx,b.vy)<.18){addProgress(n,0,20);n.ball={x:.5,y:.5,vx:0,vy:0};}n.objects=[entity(n.ball.x,n.ball.y,'golf-ball',.02),entity(n.hole.x,n.hole.y,'hole',.05)];
    return n;
  },
  botInput(s, t) { return {x:s.hole.x,y:s.hole.y,primary:t%950<120}; }
};

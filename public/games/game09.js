import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game09', number: 9, name: 'Neon Soccer', objective: 'Dribble nach vorn und dash den Ball ins Tor.', mechanic: 'soccer', controls: 'Ziehen zum Dribbeln · Tippen für Dash-Schuss', accent: '#71ff6a', physics: { controlSpeed: 9, timingSpeed: 3.1, hitRadius: 0.23, hitValue: 19, actionCooldown: 0.58, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.9 }, ai: { accuracy: 0.6, reaction: 500 },
  createState(round = 0) { return createBaseState(round, { ball:{x:.5,y:.5,vx:0,vy:0},goals:[0,0], scene: "neon soccer", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 7);
    const b=n.ball;b.vx+=(n.actors[0].x-.5)*dt*.1-(n.actors[1].x-.5)*dt*.1;b.x+=b.vx*dt;b.y+=b.vy*dt;b.vx*=.99;b.vy*=.99;for(let i=0;i<2;i++)if(n.justPrimary[i]&&distance(n.actors[i],b)<.25){b.vx+=i?-.45:.45;b.vy+=(n.inputs[i].y-.5)*.4;}if(b.x<.04||b.x>.96){const winner=b.x<.04?1:0;addProgress(n,winner,14);n.goals[winner]++;n.ball={x:.5,y:.5,vx:0,vy:0};}n.objects=[entity(n.ball.x,n.ball.y,'soccer-ball',.04)];
    return n;
  },
  botInput(s, t) { return {x:s.ball.x+.12,y:s.ball.y,primary:distance(s.actors[1],s.ball)<.22}; }
};

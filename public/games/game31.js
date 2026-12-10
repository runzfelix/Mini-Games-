import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game31', number: 31, name: 'Volleyball Spike', objective: 'Lies den Ball und schmettere im höchsten Punkt.', mechanic: 'timing', controls: 'Ziehen zur Position · Tippen für den Spike', accent: '#ff77dc', physics: { controlSpeed: 7.4, timingSpeed: 5, hitRadius: 0.18, hitValue: 18, actionCooldown: 0.47, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.4 }, ai: { accuracy: 0.66, reaction: 430 },
  createState(round = 0) { return createBaseState(round, { ball:{x:.5,y:.5,vx:.3,vy:-.25},net:.5, scene: "volleyball spike", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 8);
    const b=n.ball;b.x+=b.vx*dt;b.y+=b.vy*dt;b.vy+=.4*dt;if(b.y<.1){b.vy=Math.abs(b.vy);b.vx*=-.9;}for(let i=0;i<2;i++)if(n.justPrimary[i]&&distance(n.actors[i],b)<.3){b.vy=-.55;b.vx+=(n.inputs[i].x-.5)*.4;if((i===0&&b.x>n.net)||(i===1&&b.x<n.net)){addProgress(n,i,15);b.x=.5;b.y=.4;}}if(b.y>.95){addProgress(n,b.x<.5?1:0,8);b.y=.4;}n.objects=[entity(b.x,b.y,'volleyball',.03),entity(n.net,.5,'net',.2)];
    return n;
  },
  botInput(s, t) { return {x:.75,y:s.ball.y,primary:Math.abs(s.actors[1].y-s.ball.y)<.3&&t%520<90}; }
};

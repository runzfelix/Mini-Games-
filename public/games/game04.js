import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game04', number: 4, name: 'Laser Pong', objective: 'Lenke deine Schüsse an der Bande vorbei.', mechanic: 'timing', controls: 'Tippen im Rhythmus · Halten zum Kurvenball', accent: '#41ffb2', physics: { controlSpeed: 8, timingSpeed: 5.6, hitRadius: 0.14, hitValue: 15, actionCooldown: 0.36, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.1 }, ai: { accuracy: 0.64, reaction: 450 },
  createState(round = 0) { return createBaseState(round, { ball:{x:.5,y:.5,vx:.35,vy:.2},rallies:[0,0], scene: "laser pong", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 9);
    const b=n.ball;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.y<.05||b.y>.95)b.vy*=-1;for(let i=0;i<2;i++){if((i===0?b.x<.12&&b.vx<0:b.x>.88&&b.vx>0)&&Math.abs(b.y-n.actors[i].y)<.15){b.vx*=-1.05;b.vy+=(b.y-n.actors[i].y)*.8;n.rallies[i]++;addProgress(n,i,1.5);}if(n.justPrimary[i]&&Math.abs(b.x-n.actors[i].x)<.15)b.vy+=(n.inputs[i].y-b.y)*.4;}if(b.x<0||b.x>1){addProgress(n,b.x<0?1:0,12);b.x=.5;b.y=.5;b.vx=b.x<.5?-.3:.3;}n.objects=[entity(b.x,b.y,'pong-ball',.03)];
    return n;
  },
  botInput(s, t) { return {x:.88,y:s.ball.y,primary:s.ball.x>.7&&t%650<120}; }
};

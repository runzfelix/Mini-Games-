import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game41', number: 41, name: 'Laser Tennis', objective: 'Dreh den Schläger und lenke Laserstrahlen zurück.', mechanic: 'timing', controls: 'Ziehen zum Positionieren · Tippen zum Return', accent: '#5ffcff', physics: { controlSpeed: 7.2, timingSpeed: 6, hitRadius: 0.14, hitValue: 17, actionCooldown: 0.32, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.8 }, ai: { accuracy: 0.67, reaction: 380 },
  createState(round = 0) { return createBaseState(round, { ball:{x:.5,y:.5,vx:.34,vy:.18},returns:[0,0], scene: "laser tennis", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 11);
    const b=n.ball;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.y<.05||b.y>.95)b.vy*=-1;for(let i=0;i<2;i++){if((i===0?b.x<.13&&b.vx<0:b.x>.87&&b.vx>0)&&Math.abs(b.y-n.actors[i].y)<.16){b.vx*=-1.08;b.vy+=(n.actors[i].y-b.y)*-.5;n.returns[i]++;addProgress(n,i,2);}if(n.justPrimary[i]&&Math.abs(b.x-n.actors[i].x)<.14)b.vy+=(n.inputs[i].y-b.y)*.4;}if(b.x<0||b.x>1){addProgress(n,b.x<0?1:0,12);n.ball={x:.5,y:.5,vx:.34,vy:.18};}n.objects=[entity(b.x,b.y,'tennis-ball',.025)];
    return n;
  },
  botInput(s, t) { return {x:.9,y:s.ball.y,primary:s.ball.x>.75&&t%650<90}; }
};

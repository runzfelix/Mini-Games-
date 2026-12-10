import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game14', number: 14, name: 'Meteor Dodge', objective: 'Weiche dem Asteroidenhagel länger aus als dein Rivale.', mechanic: 'survival', controls: 'Ziehen, um den Meteoren auszuweichen', accent: '#ff7652', physics: { controlSpeed: 8, timingSpeed: 2, hitRadius: 0.13, hitValue: 8, actionCooldown: 0.7, passiveRate: 8.5, penaltyRate: 24, safeRadius: 0.17, dangerSpeed: 2.3 }, ai: { accuracy: 0.67, reaction: 350 },
  createState(round = 0) { return createBaseState(round, { meteors:[],survival:[0,0],spawn:.5, scene: "meteor dodge", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 5);
    n.spawn-=dt;if(n.spawn<=0){n.meteors.push({x:.05+(Math.floor(n.elapsed*3)%9)*.1,y:.03,vx:0,vy:.35});n.spawn=.55;}n.meteors=n.meteors.map(m=>({...m,y:m.y+m.vy*dt})).filter(m=>m.y<1);for(let i=0;i<2;i++){const hit=n.meteors.some(m=>distance(m,n.actors[i])<.08);if(hit){addProgress(n,i,-5);n.actors[i].x=i?.78:.22;}else{n.survival[i]+=dt;addProgress(n,i,dt);}}n.objects=n.meteors.map(m=>entity(m.x,m.y,'meteor',.04));
    return n;
  },
  botInput(s, t) { const m=s.meteors[0];return {x:m?clamp(m.x+.17,.08,.92):.7,y:.65}; }
};

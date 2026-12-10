import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game48', number: 48, name: 'Pool 8-Ball Mini', objective: 'Winkel den Queue-Schuss über die Bande in die Tasche.', mechanic: 'aim', controls: 'Ziehen für Queue-Winkel · tippen zum Stoß', accent: '#70ffb3', physics: { controlSpeed: 5.8, timingSpeed: 2.4, hitRadius: 0.12, hitValue: 26, actionCooldown: 0.73, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.7 }, ai: { accuracy: 0.59, reaction: 650 },
  createState(round = 0) { return createBaseState(round, { balls:[],cue:{x:.2,y:.5},pockets:[{x:.05,y:.05},{x:.95,y:.95}], scene: "pool 8-ball mini", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 11);
    n.balls=n.balls.map(b=>({...b,x:b.x+b.vx*dt,y:b.y+b.vy*dt,vx:b.vx*.99,vy:b.vy*.99})).filter(b=>b.x>.01&&b.x<.99&&b.y>.01&&b.y<.99&&Math.hypot(b.vx,b.vy)>.005);for(let i=0;i<2;i++)if(n.justPrimary[i])n.balls.push({x:n.cue.x,y:n.cue.y,vx:(n.inputs[i].x-n.cue.x)*.7,vy:(n.inputs[i].y-n.cue.y)*.7,owner:i});for(const b of n.balls)for(const p of n.pockets)if(distance(b,p)<.04){addProgress(n,b.owner,11);b.x=-1;}n.balls=n.balls.filter(b=>b.x>=0);n.objects=n.balls.map(b=>entity(b.x,b.y,'pool-ball',.025));
    return n;
  },
  botInput(s, t) { return {x:.75,y:.55,primary:t%950<130}; }
};

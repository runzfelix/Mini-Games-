import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game25', number: 25, name: 'Pinball Duel', objective: 'Lies den Bumper-Abprall und schlage den Ball zurück.', mechanic: 'timing', controls: 'Tap für Flipper · Zweittaste für Multi-Ball', accent: '#c780ff', physics: { controlSpeed: 7, timingSpeed: 6.5, hitRadius: 0.15, hitValue: 17, actionCooldown: 0.32, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.5 }, ai: { accuracy: 0.66, reaction: 390 },
  createState(round = 0) { return createBaseState(round, { ball:{x:.5,y:.5,vx:.23,vy:.16},bumpers:[.32,.68], scene: "pinball duel", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 9);
    const b=n.ball;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.x<.05||b.x>.95)b.vx*=-1;if(b.y<.05||b.y>.95)b.vy*=-1;for(let i=0;i<2;i++)if(n.justPrimary[i]){if(Math.abs(b.x-n.bumpers[i])<.2){b.vy*=-1.5;addProgress(n,i,8);}else b.vy+=(i?.25:-.25);}for(const x of n.bumpers)if(distance(b,{x,y:.5})<.08){b.vx*=-1;b.vy*=-1;}n.objects=[entity(b.x,b.y,'pinball',.03),...n.bumpers.map(x=>entity(x,.5,'bumper',.055))];
    return n;
  },
  botInput(s, t) { return {x:.7,y:.5,primary:t%500<120}; }
};

import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game01', number: 1, name: 'Neon Air Hockey', objective: 'Schlag den Puck präzise ins gegnerische Tor.', mechanic: 'aim', controls: 'Ziehen zum Zielen · Tippen zum Schuss', accent: '#23e9ff', physics: { controlSpeed: 12, timingSpeed: 5.2, hitRadius: 0.19, hitValue: 17, actionCooldown: 0.48, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.4 }, ai: { accuracy: 0.68, reaction: 420 },
  createState(round = 0) { return createBaseState(round, { puck:{x:.5,y:.5,vx:.24,vy:.12},hits:[0,0], scene: "neon air hockey", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 6);
    const b=n.puck;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.y<.05||b.y>.95)b.vy*=-1;for(let i=0;i<2;i++)if(n.justPrimary[i]){b.vx+=(i?-.55:.55);b.vy+=(n.inputs[i].y-b.y)*.55;n.hits[i]++;}for(let i=0;i<2;i++)if(Math.abs(b.x-n.actors[i].x)<.08&&Math.abs(b.y-n.actors[i].y)<.12)b.vx+=(i?-.12:.12);if(b.x<.02||b.x>.98){addProgress(n,b.x<.02?1:0,15);b.x=.5;b.y=.5;b.vx=b.x<.5?-.3:.3;}n.objects=[entity(b.x,b.y,'puck',.04)];
    return n;
  },
  botInput(s, t) { const p=s.puck;return {x:clamp(p.x+.14,.12,.88),y:clamp(p.y+p.vy*.3,.08,.92),primary:p.x>.62&&t%550<110}; }
};

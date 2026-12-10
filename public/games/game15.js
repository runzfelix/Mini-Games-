import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game15', number: 15, name: 'Cannon Artillery', objective: 'Stimme Winkel und Kraft ab, um über den Berg zu treffen.', mechanic: 'aim', controls: 'Ziehen für Winkel & Kraft · Tippen zum Feuern', accent: '#ffbd49', physics: { controlSpeed: 5.4, timingSpeed: 2.4, hitRadius: 0.12, hitValue: 27, actionCooldown: 0.88, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.5 }, ai: { accuracy: 0.56, reaction: 620 },
  createState(round = 0) { return createBaseState(round, { shells:[],wind:.04, scene: "cannon artillery", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 6);
    n.shells=n.shells??[];n.shells=n.shells.map(s=>({...s,x:s.x+s.vx*dt,y:s.y+s.vy*dt,vy:s.vy+.5*dt,t:s.t-dt})).filter(s=>s.t>0&&s.y<1);for(let i=0;i<2;i++)if(n.justPrimary[i])n.shells.push({x:i?.88:.12,y:.82,vx:i?-.4:.4,vy:-(.35+n.inputs[i].y*.5),t:2,owner:i});for(const s of n.shells)if(Math.abs(s.x-(s.owner?.12:.88))<.08&&Math.abs(s.y-.82)<.08){addProgress(n,1-s.owner,16);s.t=0;}n.objects=n.shells.map(s=>entity(s.x,s.y,'cannonball',.03));
    return n;
  },
  botInput(s, t) { return {x:.8,y:.42,primary:t%850<150}; }
};

import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game02', number: 2, name: 'Cyber Tanks', objective: 'Lande Treffer zwischen den Deckungsmauern.', mechanic: 'aim', controls: 'Zielen · Tippen zum Abprall-Schuss', accent: '#b55cff', physics: { controlSpeed: 5.8, timingSpeed: 3.2, hitRadius: 0.16, hitValue: 22, actionCooldown: 0.78, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.8 }, ai: { accuracy: 0.58, reaction: 510 },
  createState(round = 0) { return createBaseState(round, { shells:[],cover:[.32,.68],reload:[0,0], scene: "cyber tanks", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 7);
    n.shells=n.shells.map(s=>({...s,x:s.x+s.vx*dt,y:s.y+s.vy*dt,t:s.t-dt})).filter(s=>s.t>0&&s.x>=0&&s.x<=1);for(let i=0;i<2;i++)if(n.justPrimary[i]&&act(n,i,.7))n.shells.push({x:n.actors[i].x,y:n.actors[i].y,vx:i?-.7:.7,vy:(n.inputs[i].y-.5)*.8,t:1});for(const s of n.shells){if(Math.abs(s.x-n.cover[0])<.025||Math.abs(s.x-n.cover[1])<.025)s.vy+=.12;const owner=s.vx<0?1:0;if(Math.abs(s.x-n.actors[1-owner].x)<.06&&Math.abs(s.y-n.actors[1-owner].y)<.1){addProgress(n,owner,12);s.t=0;}}n.shells=n.shells.filter(s=>s.t>0);n.objects=n.shells.map(s=>entity(s.x,s.y,'shell',.025));
    return n;
  },
  botInput(s, t) { const q=s.shells[0];return {x:.78,y:q?clamp(q.y,.1,.9):.5,primary:t%850<150}; }
};

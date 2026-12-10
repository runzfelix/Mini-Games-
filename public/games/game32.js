import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game32', number: 32, name: 'Balance Beam', objective: 'Halte den Turm im Gleichgewicht und stapel weiter.', mechanic: 'balance', controls: 'Ziehen gegen das Kippen · Tippen zum Stapeln', accent: '#74baff', physics: { controlSpeed: 4.4, timingSpeed: 2.6, hitRadius: 0.16, hitValue: 14, actionCooldown: 0.43, passiveRate: 5.3, penaltyRate: 18, safeRadius: 0.15, dangerSpeed: 1.6 }, ai: { accuracy: 0.64, reaction: 480 },
  createState(round = 0) { return createBaseState(round, { tilt:[0,0],stack:[0,0], scene: "balance beam", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 9);
    for(let i=0;i<2;i++){n.tilt[i]=clamp(n.tilt[i]+((n.inputs[i].x-.5)-n.tilt[i])*dt*2,-1,1);if(n.justPrimary[i]&&Math.abs(n.tilt[i])<.18){n.stack[i]++;addProgress(n,i,4+n.stack[i]);}else if(Math.abs(n.tilt[i])>.78){n.stack[i]=0;addProgress(n,i,-dt*5);}else addProgress(n,i,dt);}n.objects=n.tilt.map((v,i)=>entity(.5,.5+v*.12,'balance-stack',.035,i));
    return n;
  },
  botInput(s, t) { return {x:.5+Math.sin(t/850)*.05,y:.5,primary:t%900<100}; }
};

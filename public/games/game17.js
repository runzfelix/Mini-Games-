import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game17', number: 17, name: 'Penalty Kick', objective: 'Ziele in die Ecke, bevor der Keeper abtaucht.', mechanic: 'aim', controls: 'Zielen auf die Tor-Ecken · Tippen zum Schuss', accent: '#4dff92', physics: { controlSpeed: 8, timingSpeed: 4.4, hitRadius: 0.16, hitValue: 22, actionCooldown: 0.64, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1 }, ai: { accuracy: 0.64, reaction: 430 },
  createState(round = 0) { return createBaseState(round, { ball:{x:.5,y:.78,vx:0,vy:0},keeper:.5, scene: "penalty kick", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 8);
    n.keeper=clamp(n.keeper+(n.inputs[1].y-.5)*dt*2,.1,.9);for(let i=0;i<2;i++)if(n.justPrimary[i]){if(i===0){const corner=n.inputs[i].x;if(Math.abs(corner-n.keeper)>.16)addProgress(n,0,18);else addProgress(n,1,5);n.ball={x:corner,y:.2,vx:0,vy:0};}else if(Math.abs(n.inputs[i].y-n.actors[0].x)>.12)addProgress(n,1,10);}n.objects=[entity(n.keeper,.2,'goalkeeper',.05),entity(n.ball.x,n.ball.y,'football',.03)];
    return n;
  },
  botInput(s, t) { return {x:.78,y:.55,primary:t%750<130}; }
};

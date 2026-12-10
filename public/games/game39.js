import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game39', number: 39, name: 'Fishing Frenzy', objective: 'Zieh im goldenen Timing-Fenster den seltenen Fang ein.', mechanic: 'timing', controls: 'Tippen, wenn der Timing-Ring gold leuchtet', accent: '#68dbff', physics: { controlSpeed: 4, timingSpeed: 5.1, hitRadius: 0.15, hitValue: 19, actionCooldown: 0.48, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1 }, ai: { accuracy: 0.64, reaction: 450 },
  createState(round = 0) { return createBaseState(round, { bobber:{y:.5,vy:0},fish:{x:.6,y:.5},catches:[0,0], scene: "fishing frenzy", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 9);
    n.bobber.vy+=.25*dt;n.bobber.y=clamp(n.bobber.y+n.bobber.vy*dt,.1,.9);n.fish.x=.5+Math.sin(n.elapsed*1.6)*.28;n.fish.y=.5+Math.cos(n.elapsed*2)*.14;for(let i=0;i<2;i++)if(n.justPrimary[i]){if(distance(n.bobber,n.fish)<.1){n.catches[i]++;addProgress(n,i,17);n.bobber.vy=-.5;}else addProgress(n,i,-2);}n.objects=[entity(.5,n.bobber.y,'bobber',.03),entity(n.fish.x,n.fish.y,'fish',.04)];
    return n;
  },
  botInput(s, t) { return {x:s.fish.x,y:s.fish.y,primary:distance(s.fish,s.bobber)<.1&&t%550<90}; }
};

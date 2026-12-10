import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game28', number: 28, name: 'Laser Maze', objective: 'Merke dir den sicheren Weg und navigiere durch den Laser.', mechanic: 'memory', controls: 'Ziehen durch den sicheren Korridor', accent: '#5dffef', physics: { controlSpeed: 5.7, timingSpeed: 3.1, hitRadius: 0.135, hitValue: 17, actionCooldown: 0.52, passiveRate: 1.1, penaltyRate: 17, safeRadius: 0.14, dangerSpeed: 1.2 }, ai: { accuracy: 0.58, reaction: 600 },
  createState(round = 0) { return createBaseState(round, { beam:{x:.5,y:.5},hits:[0,0], scene: "laser maze", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 5);
    n.beam.x=.5+Math.sin(n.elapsed)*.25;n.beam.y=.5+Math.cos(n.elapsed*.8)*.2;for(let i=0;i<2;i++){const d=distance(n.actors[i],n.beam);if(d<.13){addProgress(n,i,dt*7);if(n.justPrimary[i])n.hits[i]++;}else addProgress(n,i,-dt*2);}n.objects=[entity(n.beam.x,n.beam.y,'laser-corridor',.1)];
    return n;
  },
  botInput(s, t) { return {x:s.beam.x,y:s.beam.y,primary:distance(s.actors[1],s.beam)<.13&&t%850<100}; }
};

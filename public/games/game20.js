import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game20', number: 20, name: 'Flappy Neon Race', objective: 'Fliege durch die Lasertore – ein Tap gibt Auftrieb.', mechanic: 'race', controls: 'Tippen für Flügelschlag · Rhythmus halten', accent: '#a4ff4e', physics: { controlSpeed: 9, timingSpeed: 5.8, hitRadius: 0.14, hitValue: 14, actionCooldown: 0.3, passiveRate: 2.2, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.7 }, ai: { accuracy: 0.61, reaction: 460 },
  createState(round = 0) { return createBaseState(round, { birds:[.45,.5],velocity:[0,0],gates:[.35,.65],flaps:[0,0], scene: "flappy neon race", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 11);
    for(let i=0;i<2;i++){n.velocity[i]+=.65*dt;if(n.justPrimary[i]){n.velocity[i]=-.35;n.flaps[i]++;}n.birds[i]=clamp(n.birds[i]+n.velocity[i]*dt,.04,.96);if(Math.abs(n.birds[i]-n.gates[i])<.14)addProgress(n,i,dt*2);else addProgress(n,i,-dt);if(n.birds[i]<.05||n.birds[i]>.95){n.velocity[i]=0;n.birds[i]=.5;}}n.objects=n.birds.map((b,i)=>entity(.5,b,'flappy-bird',.04,i)).concat(n.gates.map(y=>entity(.8,y,'pipe',.08)));
    return n;
  },
  botInput(s, t) { return {x:.6,y:s.birds[1]>.6?.42:.55,primary:s.birds[1]>.6||t%800<90}; }
};

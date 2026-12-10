import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game19', number: 19, name: 'Brick Breaker Race', objective: 'Räume deine Neon-Steinwand vor dem Gegner ab.', mechanic: 'race', controls: 'Schnelle Taps beschleunigen den Paddle-Ball', accent: '#ff59c7', physics: { controlSpeed: 7, timingSpeed: 5, hitRadius: 0.14, hitValue: 15, actionCooldown: 0.34, passiveRate: 1.8, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.2 }, ai: { accuracy: 0.65, reaction: 420 },
  createState(round = 0) { return createBaseState(round, { bricks:[0,0],ballY:[.65,.65], scene: "brick breaker race", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 10);
    for(let i=0;i<2;i++)if(n.justPrimary[i]){n.bricks[i]++;n.ballY[i]=clamp(n.ballY[i]-.12,.08,.92);addProgress(n,i,2.4);}for(let i=0;i<2;i++){n.ballY[i]=clamp(n.ballY[i]+dt*(.12+n.bricks[i]*.002),.08,.95);if(n.ballY[i]>.9){n.ballY[i]=.25;addProgress(n,i,3);}}n.objects=n.ballY.map((y,i)=>entity(.5,y,'breakout-ball',.03,i)).concat([entity(.25,.25,'brick-wall',.18),entity(.75,.25,'brick-wall',.18)]);
    return n;
  },
  botInput(s, t) { return {x:.7,y:.65,primary:t%360<90}; }
};

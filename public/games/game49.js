import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game49', number: 49, name: 'Asteroid Miner', objective: 'Fang Gold-Asteroiden mit deinem Greifhaken ein.', mechanic: 'aim', controls: 'Zielen auf Erzbrocken · tippen zum Einholen', accent: '#ffe06b', physics: { controlSpeed: 7.2, timingSpeed: 3.4, hitRadius: 0.16, hitValue: 18, actionCooldown: 0.47, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.2 }, ai: { accuracy: 0.63, reaction: 470 },
  createState(round = 0) { return createBaseState(round, { rocks:[],ore:[0,0],spawn:.5, scene: "asteroid miner", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 5);
    n.spawn-=dt;if(n.spawn<=0){n.rocks.push({x:.1+(Math.floor(n.elapsed*4)%8)*.1,y:.15+(Math.floor(n.elapsed*7)%7)*.1,ore:2});n.spawn=.8;}for(let i=0;i<2;i++)if(n.justPrimary[i]){const r=n.rocks.find(o=>distance(o,n.inputs[i])<.17);if(r){r.ore--;if(r.ore<=0){n.rocks.splice(n.rocks.indexOf(r),1);n.ore[i]++;addProgress(n,i,12);}}else addProgress(n,i,-1);}n.objects=n.rocks.map(r=>entity(r.x,r.y,'asteroid',.04));
    return n;
  },
  botInput(s, t) { const r=s.rocks[0];return {x:r?.x??.75,y:r?.y??.5,primary:Boolean(r)&&t%800<110}; }
};

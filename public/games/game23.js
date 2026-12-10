import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game23', number: 23, name: 'Whack-a-Virus', objective: 'Triff grüne Viren, meide die roten Bomben.', mechanic: 'tap', controls: 'Viren antippen, sobald sie aufleuchten', accent: '#a8ff63', physics: { controlSpeed: 6, timingSpeed: 5.4, hitRadius: 0.14, hitValue: 15, actionCooldown: 0.34, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.4 }, ai: { accuracy: 0.65, reaction: 430 },
  createState(round = 0) { return createBaseState(round, { viruses:[],spawn:.3, scene: "whack-a-virus", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 7);
    n.spawn-=dt;if(n.spawn<=0){n.viruses.push({x:.1+(Math.floor(n.elapsed*5)%8)*.1,y:.15+(Math.floor(n.elapsed*7)%7)*.1,life:1.4});n.spawn=.5;}n.viruses=n.viruses.map(v=>({...v,life:v.life-dt})).filter(v=>v.life>0);for(let i=0;i<2;i++)if(n.justPrimary[i]){const k=n.viruses.findIndex(v=>distance(v,n.inputs[i])<.11);if(k>=0){n.viruses.splice(k,1);addProgress(n,i,9);}else addProgress(n,i,-1);}n.objects=n.viruses.map(v=>entity(v.x,v.y,'virus',.035));
    return n;
  },
  botInput(s, t) { const v=s.viruses[0];return {x:v?.x??.7,y:v?.y??.5,primary:Boolean(v)&&t%450<100}; }
};

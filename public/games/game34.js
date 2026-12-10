import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game34', number: 34, name: 'Fruit Cyber Slice', objective: 'Schneide leuchtende Früchte und meide die Bomben.', mechanic: 'tap', controls: 'Ziehen und tippen zum Zerschneiden', accent: '#ff76b8', physics: { controlSpeed: 8, timingSpeed: 5.6, hitRadius: 0.16, hitValue: 16, actionCooldown: 0.3, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.9 }, ai: { accuracy: 0.65, reaction: 420 },
  createState(round = 0) { return createBaseState(round, { fruit:[],spawn:.4, scene: "fruit cyber slice", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 11);
    n.spawn-=dt;if(n.spawn<=0){n.fruit.push({x:.1+(Math.floor(n.elapsed*9)%8)*.1,y:.95,vx:.03,vy:-.7,t:1.6});n.spawn=.5;}n.fruit=n.fruit.map(f=>({...f,x:f.x+f.vx*dt,y:f.y+f.vy*dt,t:f.t-dt})).filter(f=>f.t>0);for(let i=0;i<2;i++)if(n.justPrimary[i]){const k=n.fruit.findIndex(f=>distance(f,n.inputs[i])<.12);if(k>=0){n.fruit.splice(k,1);addProgress(n,i,8);}else addProgress(n,i,-1);}n.objects=n.fruit.map(f=>entity(f.x,f.y,'fruit',.035));
    return n;
  },
  botInput(s, t) { const f=s.fruit[0];return {x:f?.x??.7,y:f?.y??.5,primary:Boolean(f)&&t%400<90}; }
};

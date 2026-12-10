import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game22', number: 22, name: 'Sniper Hunt', objective: 'Folge dem Ziel durch die Deckung und triff präzise.', mechanic: 'precision', controls: 'Ziehen durchs Zielfernrohr · Tippen zum Schuss', accent: '#7cfaff', physics: { controlSpeed: 4.8, timingSpeed: 2.3, hitRadius: 0.105, hitValue: 29, actionCooldown: 0.82, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.4 }, ai: { accuracy: 0.54, reaction: 760 },
  createState(round = 0) { return createBaseState(round, { focus:[1,1], showTargets:true, scene: "sniper hunt", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 6);
    for(let i=0;i<2;i++){const steady=1-distance(n.actors[i],n.targets[i])*3;n.focus[i]=clamp(n.focus[i]+(steady>.8?dt*.2:-dt*.15),0,1);if(n.justPrimary[i]){const accuracy=1-distance(n.inputs[i],n.targets[i])/.3;addProgress(n,i,Math.max(-2,accuracy*20*n.focus[i]));n.focus[i]=Math.max(0,n.focus[i]-.25);n.targets[i]={x:.15+((Math.floor(n.elapsed*2+i)*31)%70)/100,y:.15+((Math.floor(n.elapsed*3+i)*17)%70)/100};}}n.objects=n.targets.map(t=>entity(t.x,t.y,'sniper-target',.03));
    return n;
  },
  botInput(s, t) { return {x:s.targets[1].x,y:s.targets[1].y,primary:t%900<120}; }
};

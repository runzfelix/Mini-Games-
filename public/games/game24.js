import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game24', number: 24, name: 'Color Territory', objective: 'Färbe mehr Zellen deiner Neon-Farbe als dein Gegner.', mechanic: 'race', controls: 'Ziehen und tippen, um Zellen einzunehmen', accent: '#6affd0', physics: { controlSpeed: 9, timingSpeed: 3.8, hitRadius: 0.18, hitValue: 12, actionCooldown: 0.29, passiveRate: 2.4, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.8 }, ai: { accuracy: 0.6, reaction: 500 },
  createState(round = 0) { return createBaseState(round, { territory:Array(36).fill(-1),cells:[0,0], scene: "color territory", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 8);
    for(let i=0;i<2;i++)if(n.justPrimary[i]){const x=clamp(Math.floor(n.inputs[i].x*6),0,5),y=clamp(Math.floor(n.inputs[i].y*6),0,5),cell=y*6+x,owner=n.territory[cell];if(owner!==i){if(owner>=0){n.cells[owner]--;addProgress(n,i,5);}else addProgress(n,i,3);n.territory[cell]=i;n.cells[i]++;}}n.objects=n.territory.flatMap((owner,k)=>owner<0?[]:[entity(.1+(k%6)*.13,.1+Math.floor(k/6)*.13,'territory-cell',.035,owner)]);
    return n;
  },
  botInput(s, t) { return {x:.72,y:.5,primary:t%330<90}; }
};

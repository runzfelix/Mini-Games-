import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game08', number: 8, name: 'Bomb Pass', objective: 'Passe die Bombe im richtigen Takt weiter!', mechanic: 'rhythm', controls: 'Schnelle, gleichmäßige Taps halten dich vorn', accent: '#ff704d', physics: { controlSpeed: 4, timingSpeed: 6.4, hitRadius: 0.13, hitValue: 16, actionCooldown: 0.3, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.8 }, ai: { accuracy: 0.65, reaction: 330 },
  createState(round = 0) { return createBaseState(round, { bomb:{x:.5,fuse:7,owner:0},tapChain:[0,0], scene: "bomb pass", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 6);
    n.bomb.fuse-=dt;if(n.bomb.fuse<=0){addProgress(n,1-n.bomb.owner,10);n.bomb={x:.5,fuse:7,owner:1-n.bomb.owner};}for(let i=0;i<2;i++)if(n.justPrimary[i]){const good=Math.abs(Math.sin(n.elapsed*4))<.25;if(good){n.tapChain[i]++;n.bomb.owner=i;n.bomb.x=i?.75:.25;n.bomb.fuse=Math.min(7,n.bomb.fuse+1);addProgress(n,i,3+n.tapChain[i]);}else n.tapChain[i]=0;}n.objects=[entity(n.bomb.x,.5,'bomb',.055)];
    return n;
  },
  botInput(s, t) { return {x:.65,y:.5,primary:Math.abs(Math.sin(t/250))<.3}; }
};

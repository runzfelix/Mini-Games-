import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game50', number: 50, name: 'Boss Raid 1v1', objective: 'Lande Treffer auf den Cyber-Boss, bevor der Rivale es tut.', mechanic: 'combat', controls: 'Ziehen zum Zielen · tippen für Angriff · halten zum Blocken', accent: '#fb5bff', physics: { controlSpeed: 8.4, timingSpeed: 4, hitRadius: 0.24, hitValue: 18, actionCooldown: 0.5, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 1.1 }, ai: { accuracy: 0.66, reaction: 420 },
  createState(round = 0) { return createBaseState(round, { boss:{x:.5,y:.28,hp:100,phase:0},stamina:[1,1],guard:[0,0],combo:[0,0], scene: "boss raid 1v1", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 6);
    n.boss.phase+=dt;n.boss.x=.5+Math.sin(n.boss.phase)*.23;for(let i=0;i<2;i++){const d=distance(n.actors[i],n.boss);if(n.justSecondary[i])n.guard[i]=.35;n.guard[i]=Math.max(0,n.guard[i]-dt);if(n.justPrimary[i]&&d<.35&&n.stamina[i]>.12){const attack=Math.sin(n.boss.phase*2)>.78;addProgress(n,i,n.guard[i]?3:attack?12:8);n.boss.hp=Math.max(0,n.boss.hp-(n.guard[i]?1:5));n.combo[i]++;n.stamina[i]-=.12;}n.stamina[i]=Math.min(1,n.stamina[i]+dt*.1);}if(n.boss.hp===0){addProgress(n,n.progress[0]>=n.progress[1]?0:1,18);n.boss.hp=100;}n.objects=[entity(n.boss.x,.28,'raid-boss',.09),...n.actors.map((a,i)=>entity(a.x,a.y,n.guard[i]?'guard':'raider',.045,i))];
    return n;
  },
  botInput(s, t) { return {x:s.boss.x,y:.45,primary:distance(s.actors[1],s.boss)<.35&&t%600<120,secondary:Math.sin(t/400)>.55}; }
};

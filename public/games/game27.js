import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game27', number: 27, name: 'Math Blitz', objective: 'Löse die Blitzaufgabe und antworte vor deinem Rivalen.', mechanic: 'sequence', controls: 'Korrekte Antwort antippen · Tempo macht Punkte', accent: '#ffe56b', physics: { controlSpeed: 5, timingSpeed: 3.8, hitRadius: 0.12, hitValue: 20, actionCooldown: 0.57, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.7 }, ai: { accuracy: 0.6, reaction: 530 },
  createState(round = 0) { return createBaseState(round, { question:[3,2],streak:[0,0],nextQuestion:1, scene: "math blitz", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 11);
    n.nextQuestion-=dt;if(n.nextQuestion<=0){n.question=[2+Math.floor(n.elapsed)%5,1+Math.floor(n.elapsed*1.7)%4];n.nextQuestion=2;}for(let i=0;i<2;i++)if(n.justPrimary[i]){const answer=n.question[0]+n.question[1];if(Math.round(n.inputs[i].x*10)===answer){n.streak[i]++;addProgress(n,i,7+n.streak[i]);}else{n.streak[i]=0;addProgress(n,i,-3);}}n.objects=[entity(.5,.35,'math-question',.14)];
    return n;
  },
  botInput(s, t) { const a=s.question[0]+s.question[1];return {x:a/10,y:.6,primary:t%1700<120}; }
};

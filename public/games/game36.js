import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game36', number: 36, name: 'Connect 4 Neon', objective: 'Verbinde vier Neon-Steine, bevor der Timer abläuft.', mechanic: 'strategy', controls: 'Spalte wählen und tippen · Blocken mit Zweittaste', accent: '#ffc64a', physics: { controlSpeed: 5, timingSpeed: 2.5, hitRadius: 0.16, hitValue: 18, actionCooldown: 0.68, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.7 }, ai: { accuracy: 0.62, reaction: 510 },
  createState(round = 0) { return createBaseState(round, { board:Array(42).fill(-1),turn:0,columns:Array(7).fill(0), scene: "connect 4 neon", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 6);
    for(let i=0;i<2;i++)if(n.justPrimary[i]&&n.turn===i){const c=clamp(Math.floor(n.inputs[i].x*7),0,6);if(n.columns[c]<6){const row=5-n.columns[c];n.board[row*7+c]=i;n.columns[c]++;n.turn=1-i;const hasFour=[[1,0],[0,1],[1,1],[1,-1]].some(([dx,dy])=>{let count=1;for(const sign of [-1,1]){let x=c+dx*sign,y=row+dy*sign;while(x>=0&&x<7&&y>=0&&y<6&&n.board[y*7+x]===i){count++;x+=dx*sign;y+=dy*sign;}}return count>=4;});if(hasFour){addProgress(n,i,22);n.board=Array(42).fill(-1);n.columns=Array(7).fill(0);}}}n.objects=n.board.flatMap((v,k)=>v<0?[]:[entity(.08+k%7*.14,.12+Math.floor(k/7)*.14,'connect-token',.04,v)]);
    return n;
  },
  botInput(s, t) { return {x:.5,y:.5,primary:s.turn===1&&t%700<100}; }
};

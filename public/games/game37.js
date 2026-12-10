import { createBaseState, advance, addProgress, act, clamp, distance, entity } from './engine.js';

export default {
  id: 'game37', number: 37, name: 'Tic-Tac-Toe Blitz', objective: 'Setze eine Dreierreihe – jeder Zug hat nur drei Sekunden.', mechanic: 'strategy', controls: 'Feld wählen und tippen · schnell spielen!', accent: '#b67aff', physics: { controlSpeed: 5, timingSpeed: 3.7, hitRadius: 0.17, hitValue: 19, actionCooldown: 0.42, passiveRate: 0, penaltyRate: 0, safeRadius: 0.1, dangerSpeed: 0.8 }, ai: { accuracy: 0.71, reaction: 390 },
  createState(round = 0) { return createBaseState(round, { board:Array(9).fill(-1),turn:0,moves:[0,0], scene: "tic-tac-toe blitz", objects: [] }); },
  step(state, inputs, dt) {
    const n = advance(state, inputs, dt, 7);
    for(let i=0;i<2;i++)if(n.justPrimary[i]&&n.turn===i){const c=clamp(Math.floor(n.inputs[i].x*3),0,2)+3*clamp(Math.floor(n.inputs[i].y*3),0,2);if(n.board[c]<0){n.board[c]=i;n.moves[i]++;n.turn=1-i;const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];if(wins.some(w=>w.every(k=>n.board[k]===i))){addProgress(n,i,24);n.board=Array(9).fill(-1);n.moves=[0,0];}}}n.objects=n.board.flatMap((v,k)=>v<0?[]:[entity(.28+k%3*.22,.28+Math.floor(k/3)*.22,v?'nought':'cross',.06,v)]);
    return n;
  },
  botInput(s, t) { return {x:.5,y:.5,primary:s.turn===1&&t%850<100}; }
};

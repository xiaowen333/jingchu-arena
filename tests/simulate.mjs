import {LENGTHS,createGame,act,templates,current,computer,ranking,validSave} from '../src/game.js';
import {strict as assert} from 'node:assert';

export function simulate(n,limit,seed,validate=false,tourMode=0) {
  const s=createGame({players:templates().slice(0,n),limit,seed});
  let steps=0,choices=0;
  const events=new Set();
  while(s.phase!=='done') {
    assert.ok(steps++<limit*n*25);
    if(validate) assert.ok(validSave(s),'invalid state at '+s.phase);
    const p=current(s), was=p.bot;
    if(s.phase==='choose') {
      events.add(s.offer.kind);
      if(!was) choices++;
    }
    p.bot=true;
    const move=computer(s) || {type:'tick',tourMode};
    p.bot=was;
    assert.ok(act(s,move), JSON.stringify(move));
  }
  if(validate) assert.ok(validSave(s));
  return {s,steps,choices,events};
}
if(import.meta.main) {
  for(const n of [2,3,4,5,6]) for(const limit of LENGTHS) {
    const runs=Number(process.argv[2]||150);
    const wins=Array(n).fill(0);
    let total=0,losers=0,cash=0,decisions=0,lots=0,income=0,loser0=0;
    for(let i=0;i<runs;i++) {
      const {s,choices}=simulate(n,limit,(i*122333)>>>0,false,1);
      const rank=ranking(s);
      wins[rank[0].id]++;
      decisions+=choices;
      loser0+=s.players[0].out;
      for(const p of rank) {
        total+=p.net;cash+=p.cash;losers+=p.out;lots+=p.plots;income+=p.income;
      }
    }
    const mean=(v,d=n)=>+(v/runs/d).toFixed(2);
    console.log({n,limit,wins,choices:mean(decisions,1),avg:mean(total),cash:mean(cash),owned:mean(lots,1),rent:mean(income),out:mean(losers),out0:mean(loser0,1)});
  }
}

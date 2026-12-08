import { difference, intersect, powerSet, product, subset, symmetric, union } from '../math/discrete.js';
import { button, escape } from '../ui.js';
import { board, prompt } from './board.js';

const ops=[
  ['A ∪ B','Pick all members of either garden, including the shared bed.',union],
  ['A ∩ B','Pick the plants shared by both gardens.',intersect],
  ['A ∖ B','Pick the plants in A but outside B.',difference],
  ['Aᶜ','Pick all plants in the universe outside A.',(a,b,u)=>difference(u,a)],
  ['A △ B','Pick the plants in exactly one garden.',symmetric],
];

export function mount(root,ctx,id) {
  board(root,ctx,id,(area,round)=>{
    const all=['Aster','Basil','Clover','Daisy','Fern','Iris','Mint','Poppy'].slice(0,Math.min(8,5+Math.floor(round.number/3)));
    const a=all.filter((_,i)=>i===0||round.random()<.56);
    const b=all.filter((_,i)=>i===1||round.random()<.56);
    const mode=(round.number-1)%8;
    let candidates=all;
    let expected;
    let instruction;
    let title;
    const region=(x,y,fill,text)=>`<g><circle cx="${x}" cy="${y}" r="66" fill="${fill}" fill-opacity=".60" stroke="#8b7097"/><text x="${x+(x<160?-39:39)}" y="34" text-anchor="middle">${text}</text></g>`;
    const garden=`<svg class="venn" viewBox="0 0 320 160" aria-label="Two overlapping garden beds">
      ${region(113,83,'#c1dcab','A')}${region(207,83,'#efb9cb','B')}
      <text x="75" y="83" text-anchor="middle">${difference(a,b).length}</text>
      <text x="160" y="83" text-anchor="middle">${intersect(a,b).length}</text>
      <text x="245" y="83" text-anchor="middle">${difference(b,a).length}</text>
      <text x="18" y="145">Outside ${difference(all,union(a,b)).length}</text></svg>`;
    if(mode<5) {
      [title,instruction]=ops[mode];
      expected=ops[mode][2](a,b,all);
    } else {
      const first=a.slice(0,3);
      const second=b.slice(0,3);
      if(mode===5) {
        title='Subsets';
        instruction='Select each group completely contained in A.';
        const groups=[first,[all[0]],[],[...first,'Oak'],[...second,'Rose']];
        candidates=groups.map(group=>'{'+group.join(', ')+'}');
        expected=groups.filter(group=>subset(group,a)).map(group=>'{'+group.join(', ')+'}');
      } else if(mode===6) {
        title='Cartesian product';
        instruction='Select each ordered pair in A × B.';
        const good=product(first.slice(0,2),second.slice(0,2));
        const pairs=[...good,['Oak',second[0]],[first[0],'Rose']];
        candidates=pairs.map(pair=>'('+pair.join(', ')+')');
        expected=good.map(pair=>'('+pair.join(', ')+')');
      } else {
        title='Power set';
        instruction='Select every subset of the two listed plants, including the empty set.';
        const pair=all.slice(0,2);
        expected=powerSet(pair).map(group=>'{'+group.join(', ')+'}');
        candidates=[...expected,'{Oak}', '{Aster, Fern}'];
      }
    }
    area.innerHTML=prompt(title,instruction)+garden+
      `<div class="row"><span class="value-chip">A = {${a.join(', ')}}</span><span class="value-chip">B = {${b.join(', ')}}</span></div>
        <div class="row game-tokens">${[...new Set(candidates)].map(value=>button(value,'small',`data-token="${escape(value)}" aria-pressed="false"`)).join('')}</div>
        <div class="row">${button('Check basket','primary','data-check')}</div>`;
    const picked=new Set();
    for(const item of area.querySelectorAll('[data-token]')) item.onclick=()=>{
      if(picked.has(item.dataset.token))picked.delete(item.dataset.token);else picked.add(item.dataset.token);
      item.setAttribute('aria-pressed',String(picked.has(item.dataset.token)));
    };
    area.querySelector('[data-check]').onclick=()=>{
      const result=round.answer(picked.size===new Set(expected).size&&expected.every(item=>picked.has(item)),
        picked.size===new Set(expected).size&&expected.every(item=>picked.has(item))
          ? `Correct basket: ${expected.join(', ')||'the empty selection'}.` : 'Check the membership rule against each plant or group.');
      if(result)for(const item of area.querySelectorAll('button'))item.disabled=true;
    };
  },{label:'Garden',duration:45});
}

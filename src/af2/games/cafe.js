import { button } from '../ui.js';
import { board, prompt } from './board.js';

export function mount(root,ctx,id) {
  board(root,ctx,id,(area,round)=>{
    const n=round.pick(4,8), max=round.pick(4,9);
    const people=Array.from({length:n},(_,i)=>({name:String.fromCharCode(65+i), cups:round.pick(1,max)}));
    const amount=round.pick(2,max);
    const mode=(round.number-1)%4;
    const larger=people.filter(order=>order.cups>=amount);
    const small=people.filter(order=>order.cups<amount);
    const qualifies=mode===2?people.filter(order=>people.some(other=>other.cups>order.cups)):larger;
    const fail=mode===2?people.filter(order=>!qualifies.includes(order)):small;
    const expected=mode===1?larger.length>0:mode===3?larger.length===0:fail.length===0;
    const wording=[
      `∀x (cups(x) ≥ ${amount})`,
      `∃x (cups(x) ≥ ${amount})`,
      '∀x ∃y (cups(y) > cups(x))',
      `¬∃x (cups(x) ≥ ${amount})`,
    ][mode];
    const evidence=mode===1?(expected?qualifies:[]):mode===3?(expected?[]:larger):expected?[]:fail;
    area.innerHTML=prompt('Read the orders',mode===2?'Is there a strictly larger order for every customer?':'The domain consists only of the named customers below.')+
      `<p class="play-formula math">${wording}</p><div class="row game-tokens">${people.map(({name,cups})=>button(
        `Customer ${name} · ${cups} cups`,'small',`data-order="${name}" aria-pressed="false"`)).join('')}</div>
      <p>When a single customer proves or disproves the statement, select that order before answering.</p>
      <div class="logic-actions">${button('TRUE','true','data-answer="true"')}${button('FALSE','false','data-answer="false"')}</div>`;
    let picked;
    for(const order of area.querySelectorAll('[data-order]'))order.onclick=()=>{
      picked=picked===order.dataset.order?null:order.dataset.order;
      for(const other of area.querySelectorAll('[data-order]'))other.setAttribute('aria-pressed',String(other.dataset.order===picked));
    };
    for(const control of area.querySelectorAll('[data-answer]'))control.onclick=()=>{
      const choice=control.dataset.answer==='true';
      const witness=evidence.some(customer=>customer.name===picked);
      if(choice===expected&&evidence.length&&!picked){ round.note('Select a witness or counterexample order.'); return; }
      const correct=choice===expected&&(!evidence.length||witness);
      if(round.answer(correct,correct?
        evidence.length?`Customer ${picked} gives the required evidence in this finite domain.`:'Checking all the listed orders establishes this answer in the stated domain.':
        'Check the scope of the quantifier and compare your selected order with the threshold or the other orders.')){
        for(const item of area.querySelectorAll('button'))item.disabled=true;
      }
    };
  },{label:'Order',duration:42});
}

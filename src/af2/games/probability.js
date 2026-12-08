import { fraction, numeric } from '../math/discrete.js';
import { shuffle } from '../questions.js';
import { button, escape } from '../ui.js';
import { board, prompt } from './board.js';

export function mount(root,ctx,id) {
  board(root,ctx,id,(area,round)=>{
    const mode=(round.number-1)%4;
    const count=round.pick(5,9), low=round.pick(2,count-1);
    const d6=Array.from({length:count},(_,index)=>String(index+1));
    const sample=[
      { all:d6, valid:d6, test:value=>+value>=low, question:`Roll a fair d${count}. What is the probability of rolling at least ${low}?`, action:'Roll' },
      { all:['HH','HT','TH','TT'], valid:['HH','HT','TH'], test:value=>value==='HH', question:'Two fair coins are flipped. Given that at least one is heads, what is the chance both are heads?', action:'Flip' },
      { all:['A♥','A♣','2♥','2♣','3♥','3♣','4♥','4♣'], valid:['A♥','A♣','2♥','2♣','3♥','3♣','4♥','4♣'], test:value=>value.includes('♥')||value[0]==='A',
        question:'A card is drawn uniformly from these eight cards. What is the probability of an ace or a heart?', action:'Draw' },
      { all:d6, valid:d6.filter(x=>+x>=low), test:value=>+value%2===0, question:`Given a fair d${count} roll at least ${low}, what is the probability it is even?`, action:'Roll' },
    ][mode];
    const expected=sample.valid.filter(sample.test);
    const answer=fraction(expected.length,sample.valid.length);
    const selected=new Set();
    area.innerHTML=prompt('Pick the favourable outcomes',sample.question)+
      `<div class="row game-tokens probability-tokens">${sample.all.map(value=>button(value,'math',`data-outcome="${escape(value)}" aria-pressed="false" ${sample.valid.includes(value)?'':'disabled title="Outside the condition"'}`)).join('')}</div>
      <form class="row"><label class="field">Exact probability<input name="fraction" type="text" placeholder="e.g. 1/3" autocomplete="off"></label>
        <button type="submit" class="button primary">Check probability</button></form><div class="row">${button(sample.action+' once','small','data-sample')}
        <span id="experiment" aria-live="polite">A single trial illustrates the experiment.</span></div>`;
    for(const control of area.querySelectorAll('[data-outcome]')) control.onclick=()=>{
      const key=control.dataset.outcome;
      if(selected.has(key))selected.delete(key);else selected.add(key);
      control.setAttribute('aria-pressed',String(selected.has(key)));
    };
    area.querySelector('[data-sample]').onclick=()=>{
      const picked=shuffle(sample.valid,round.random)[0];
      area.querySelector('#experiment').textContent=`One simulated outcome: ${picked}. Exact probability uses every possible outcome.`;
      for(const control of area.querySelectorAll('[data-outcome]'))control.toggleAttribute('data-sample-highlight',control.dataset.outcome===picked);
    };
    const form=area.querySelector('form');
    form.onsubmit=event=>{
      event.preventDefault();
      if(!form.elements.fraction.value.trim()){round.note('Enter an exact probability as a fraction or integer.');return;}
      const right=expected.length===selected.size&&expected.every(x=>selected.has(x))&&numeric(form.elements.fraction.value)===answer;
      if(round.answer(right,right?`${expected.length} of the ${sample.valid.length} equally likely outcomes satisfy the event. Probability ${answer}.`:
        `Count only the ${sample.valid.length} outcomes inside the condition. Select every favourable outcome, then reduce the exact fraction.`)){
        for(const item of area.querySelectorAll('button,input'))item.disabled=true;
      }
    };
  },{label:'Experiment',duration:54});
}

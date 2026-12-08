import { mapping } from '../math/discrete.js';
import { button } from '../ui.js';
import { board, prompt } from './board.js';

export function mount(root,ctx,id) {
  board(root,ctx,id,(area,round)=>{
    const mode=(round.number-1)%7;
    const n=Math.min(6,3+Math.floor(round.number/3));
    const a=Array.from({length:mode===2?n+1:n},(_,i)=>String.fromCharCode(97+i));
    const b=Array.from({length:mode===1?n+1:n},(_,i)=>String(i+1));
    if (mode===6) {
      const collision=round.pick(0,1)===0;
      const arrows=a.map((value,index)=>[value,b[index]]);
      if (collision) arrows.push([a[0],b[1]]); else arrows.pop();
      const reason=collision?'An input has two outputs':'An input has no output';
      area.innerHTML=prompt('Diagnose a mapping',`Domain {${a.join(', ')}}. Codomain {${b.join(', ')}}.`)+
        `<p class="play-formula math">${arrows.map(([x,y])=>x+' ↦ '+y).join(' · ')}</p><div class="row">${['An input has two outputs','An input has no output','This is a valid function']
          .map((label,index)=>button(label,'small',`data-diagnosis="${index}"`)).join('')}</div>`;
      for (const control of area.querySelectorAll('button')) control.onclick=()=>{
        const valid=mapping(a,b,arrows).valid;
        const correct=!valid && control.textContent.trim()===reason;
        if (round.answer(correct,correct?reason+'; a function assigns exactly one output per input.':'Check each domain element and count its outgoing arrows.')) {
          for (const option of area.querySelectorAll('button')) option.disabled=true;
        }
      };
      return;
    }
    const target=mode===4 ? b.slice().reverse() : mode===5 ? b.map((_,i)=>b[(i+1)%b.length]) : null;
    const descriptions=[
      'Draw exactly one arrow from each input. Outputs may be shared.',
      'Draw an injective function. There should be no collisions.',
      'Draw a surjective function. Every output must be used.',
      'Draw a bijection. Each output needs exactly one preimage.',
      'Compose f(a)=1, f(b)=2, etc. with g that reverses the listed outputs.',
      'Draw the inverse of the reverse-direction rule that sends output i to the previous letter cyclically.',
    ];
    const y=(index)=>33+index*37;
    const pairs=new Map();
    let selected;
    area.innerHTML=prompt(['Build a function','Avoid collisions','Use all outputs','Make a bijection','Compose two functions','Reverse a bijection'][mode],descriptions[mode])+
      `<div class="mapping-board" style="--map-rows:${Math.max(a.length,b.length)}">
        <svg viewBox="0 0 260 ${24+Math.max(a.length,b.length)*37}" preserveAspectRatio="none" aria-hidden="true"></svg>
        <div class="node-column">${a.map(value=>button(value,'small math',`data-from="${value}" aria-pressed="false"`)).join('')}</div>
        <div class="node-column">${b.map(value=>button(value,'small math',`data-to="${value}"`)).join('')}</div>
      </div><p id="arrows-readout" aria-live="polite">Select an input, then an output.</p>
      <div class="row">${button('Check mapping','primary','data-check')}${button('Clear arrows','small','data-clear')}</div>`;
    function draw() {
      area.querySelector('svg').innerHTML=[...pairs].map(([key,value])=>`<line x1="30" y1="${y(a.indexOf(key))-9}" x2="230" y2="${y(b.indexOf(value))-9}"/>`).join('');
      area.querySelector('#arrows-readout').textContent= pairs.size?[...pairs].map(([key,value])=>key+' ↦ '+value).join(' · '): 'Select an input, then an output.';
      for(const node of area.querySelectorAll('[data-from]'))node.setAttribute('aria-pressed',String(node.dataset.from===selected));
    }
    for(const node of area.querySelectorAll('[data-from]'))node.onclick=()=>{selected=node.dataset.from;draw();};
    for(const node of area.querySelectorAll('[data-to]'))node.onclick=()=>{
      if(!selected){round.note('Select an input first.'); return;}
      pairs.set(selected,node.dataset.to);
      selected=null;
      draw();
    };
    area.querySelector('[data-clear]').onclick=()=>{pairs.clear();selected=null;draw();};
    area.querySelector('[data-check]').onclick=()=>{
      const info=mapping(a,b,[...pairs]);
      const correct=info.valid&&[true,info.injective,info.surjective,info.bijective,
        target?.every((value,i)=>pairs.get(a[i])===value),target?.every((value,i)=>pairs.get(a[i])===value)][mode];
      const summary=!info.valid?'At least one input has no assigned output.':`This is a function. Injective: ${info.injective?'yes':'no'}. Surjective: ${info.surjective?'yes':'no'}.`;
      if(round.answer(Boolean(correct),summary+(correct?' The required mapping is complete.':mode>=4?' Follow the specified arrows to check each output.':''))) {
        for(const item of area.querySelectorAll('button'))item.disabled=true;
      }
    };
  },{label:'Mapping',duration:54});
}

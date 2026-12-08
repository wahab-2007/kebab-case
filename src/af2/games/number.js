import { euclid, factors, mod, numeric } from '../math/discrete.js';
import { board, prompt } from './board.js';

export function mount(root,ctx,id) {
  board(root,ctx,id,(area,round)=>{
    const a=round.pick(28,105+round.number*4), b=round.pick(4,22);
    const mode=(round.number-1)%3;
    const n=b*round.pick(2,9);
    const {gcd,steps}=euclid(a,b);
    let step=0;
    area.innerHTML=prompt(['Follow the remainders','Find the residue','Snap prime factors together'][mode],
      ['Fill the remainder at each step of Euclid’s algorithm.','Use a nonnegative residue below the modulus.','Type all prime factors, including repeats.'][mode])+
      `<div id="number-chain" class="stack"></div><form class="row"><label class="field">Answer<input type="text" name="answer" autocomplete="off"></label><button class="button primary" type="submit">Check step</button></form>`;
    const chain=area.querySelector('#number-chain');
    const form=area.querySelector('form');
    function line() {
      chain.innerHTML=mode===0?steps.slice(0,step+1).map(([x,y,q,r],i)=>`<p class="play-formula math">${x} = ${q} · ${y} + ${i<step?r:'?'}</p>`).join(''):
        `<p class="play-formula math">${mode===1?`−${a} ≡ ? (mod ${b})`:`${n} = ? × …`}</p>`;
    }
    form.onsubmit=event=>{
      event.preventDefault();
      const input=form.elements.answer;
      if(!input.value.trim()){round.note('Enter an answer first.');return;}
      const read=numeric(input.value);
      let correct,feedback;
      if(mode===0) {
        const next=steps[step][3];
        if(read===String(next)&&step<steps.length-1){step++;line();input.value='';round.note('Correct remainder. Now use it in the next division.');return;}
        correct=read===String(next);
        feedback=correct?`The last nonzero divisor is ${gcd}, the greatest common divisor.`:'Subtract the quotient times the divisor from the dividend.';
      } else if(mode===1) {
        correct=read===String(mod(-a,b));
        feedback=correct?`The residue is ${read}. The difference from −${a} is a multiple of ${b}.`:'Add a multiple of the modulus until the residue lies in range.';
      } else {
        const target=factors(n);
        const parts=input.value.trim().split(/[, ×*]+/).map(Number).sort((x,y)=>x-y);
        correct=parts.length===target.length&&target.every((value,index)=>value===parts[index]);
        feedback=correct?`${n} = ${target.join(' × ')}. Every factor is prime.`:'The factors must multiply to the number, and every factor must be prime.';
      }
      if(round.answer(correct,feedback))for(const item of form.elements)item.disabled=true;
    };
    line();
  },{label:'Bench',duration:50});
}

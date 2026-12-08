import { controls } from '../exercise.js';
import { generated, grade } from '../questions.js';
import { button } from '../ui.js';
import { board, prompt } from './board.js';

export function mount(root,ctx,id) {
  board(root,ctx,id,(area,round)=>{
    const w=round.number%2?5:6;
    const style=w===6?2:Math.floor(round.number/2)%3;
    const question=generated(w,round.number*3+style,'proof-'+round.pick(1,999));
    const title=question.type==='order'?'Assemble the argument':question.type==='match'?'Match the contrapositives':'Check the inference';
    area.innerHTML=prompt(title,question.prompt)+`<div data-pieces></div><div class="row">
      ${button('Check proof','primary','data-check')}${button('Hint','small','data-hint')}</div>`;
    const read=controls(area.querySelector('[data-pieces]'),question,null);
    area.querySelector('[data-hint]').onclick=()=>round.note(question.hint);
    area.querySelector('[data-check]').onclick=()=>{
      const correct=grade(question,read());
      if(round.answer(correct,correct?question.explanation:'Check that each step appears after all the steps it depends on.')){
        for(const item of area.querySelectorAll('button'))item.disabled=true;
        for(const item of area.querySelectorAll('li'))item.draggable=false;
      }
    };
  },{label:'Proof',duration:52});
}

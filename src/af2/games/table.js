import { logicGenerator, render, truthTable } from '../math/logic.js';
import { button, escape } from '../ui.js';
import { board, prompt } from './board.js';

export function mount(root,ctx,id) {
  board(root,ctx,id,(area,round)=>{
    const problem=logicGenerator(round.random)(Math.min(5,1+Math.floor(round.number/2)));
    const showIntermediate=(problem.ast.child??problem.ast.left) && round.number>=3;
    const intermediate=showIntermediate ? problem.ast.child??problem.ast.left : null;
    const formulas=intermediate?[intermediate,problem.ast]:[problem.ast];
    const {names,rows}=truthTable(...formulas);
    const targets=rows.map(row=>row.values.map(value=>value?'T':'F'));
    area.innerHTML=prompt('Fill the circuit',`Complete the table for ${problem.expression}. Use 1 or 0 to enter T or F and the arrows to move.`)+
      `<div class="table-scroll"><table class="factory math"><thead><tr>${[...names,...formulas.map(formula=>render(formula))].map(name=>`<th scope="col">${escape(name)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((row,i)=>`<tr>${names.map(name=>`<td>${row.assignment[name]?'T':'F'}</td>`).join('')}${formulas.map((_,j)=>`<td>
        <select aria-label="Row ${i+1}, result ${j+1}" data-cell="${i}/${j}"><option value="">?</option><option>T</option><option>F</option></select></td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="row">${button('Check circuit','primary','data-check')}${button('Show first row','small','data-hint')}</div>`;
    const cells=[...area.querySelectorAll('select')];
    for(const select of cells)select.onfocus=()=>{
      for(const previous of area.querySelectorAll('tr[data-active]'))previous.removeAttribute('data-active');
      select.closest('tr').setAttribute('data-active','');
    };
    for(const select of cells) select.onkeydown=event=>{
      const [r,c]=select.dataset.cell.split('/').map(Number);
      if(['1','0','t','f','T','F'].includes(event.key)) {
        event.preventDefault(); select.value=/[1t]/i.test(event.key)?'T':'F';
        cells[cells.indexOf(select)+1]?.focus();
        return;
      }
      const shifts={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]};
      const shift=shifts[event.key];
      if(shift) { event.preventDefault(); area.querySelector(`[data-cell="${r+shift[0]}/${c+shift[1]}"]`)?.focus(); }
    };
    area.querySelector('[data-check]').onclick=()=>{
      if(cells.some(select=>!select.value)) {round.note('Fill every output cell first.');return;}
      let bad=0;
      for(const select of cells) {
        const [r,c]=select.dataset.cell.split('/').map(Number);
        const correct=select.value===targets[r][c];
        select.toggleAttribute('aria-invalid',!correct);
        if(!correct) bad++;
      }
      const correct=round.answer(bad===0,bad?`${bad} marked cells need another look. Re-evaluate their row assignments.`:'Every row is correct. Each column follows its own expression.');
      if(correct)for(const cell of cells)cell.disabled=true;
    };
    area.querySelector('[data-hint]').onclick=()=>{
      const assignment=names.map(name=>name+' = '+(rows[0].assignment[name]?'T':'F')).join(', ');
      round.note(`First row${assignment?' ('+assignment+')':''}: ${targets[0].join(', ')}. Start with the innermost connective.`);
    };
  },{label:'Circuit',duration:70});
}

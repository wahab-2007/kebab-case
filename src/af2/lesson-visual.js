import { evaluate, parse, truthTable } from './math/logic.js';
import { euclid, fraction, graph, intersect, union } from './math/discrete.js';
import { button, escape } from './ui.js';

export function mountVisual(root,lesson) {
  const index=lesson.index;
  const example = root.querySelector('[data-example-visual]');

  if(lesson.week===1) {
    const formula=['P','¬P','P ∧ Q','P ∨ Q','P → Q','P ↔ Q','P ∨ Q ∧ R','P ∨ ¬P','¬P ∨ Q','¬(P ∧ Q)'][index-1];
    const ast=parse(formula);
    const {names,rows}=truthTable(ast);
    example.innerHTML=`<p class="math">${formula}</p><div class="row">${rows.map((row,i)=>button(names.map(key=>key+'='+(row.assignment[key]?'T':'F')).join(' '),'small math',`data-row="${i}"`)).join('')}</div><p data-row-output aria-live="polite"></p>`;
    function show(rowNo) {
      const trace=[];
      const final=evaluate(ast,rows[rowNo].assignment,trace);
      example.querySelector('[data-row-output]').textContent=trace.length ? trace.map(step=>step.expression+' = '+(step.answer?'T':'F')).join(' · ') :
        formula+' = '+(final?'T':'F');
      for(const control of example.querySelectorAll('[data-row]'))control.setAttribute('aria-pressed',String(Number(control.dataset.row)===rowNo));
    }
    for(const control of example.querySelectorAll('[data-row]'))control.onclick=()=>show(Number(control.dataset.row));
    return show(0);
  }
  if(lesson.week===2 || lesson.week===8) {
    const values=[1,2,3,4,5,6];
    const selected=new Set(values.slice(0,3));
    example.innerHTML=`<p>${lesson.week===2?'Toggle elements of the domain. The predicate is “x is even”.':'Toggle the allowed die faces to change the condition. Find the chance of an even outcome.'}</p>
      <div class="row">${values.map(value=>button(value,'small',`data-number="${value}"`)).join('')}</div><p class="math" data-row-output aria-live="polite"></p>`;
    function show() {
      for(const control of example.querySelectorAll('[data-number]'))control.setAttribute('aria-pressed',String(selected.has(Number(control.dataset.number))));
      const hits=[...selected].filter(value=>value%2===0);
      example.querySelector('[data-row-output]').textContent=lesson.week===2?`∃x Even(x): ${hits.length>0?'true':'false'} · ∀x Even(x): ${hits.length===selected.size?'true':'false'}`:
        selected.size?`P(even ∣ allowed) = ${fraction(hits.length,selected.size)}`:'The condition has zero probability.';
    }
    for(const control of example.querySelectorAll('[data-number]'))control.onclick=()=>{
      const value=Number(control.dataset.number);
      if(selected.has(value))selected.delete(value);else selected.add(value);
      show();
    };
    return show();
  }
  if(lesson.week===3) {
    const a=['a','b'],b=['b','c'];
    const choices=[['Union',union],['Intersection',intersect]];
    example.innerHTML=`<svg class="venn" viewBox="0 0 300 145" aria-label="A contains a and b. B contains b and c.">
      <circle cx="106" cy="72" r="58" fill="#c1dcab" stroke="#8a6c90"/><circle cx="194" cy="72" r="58" fill="#efb9cb" fill-opacity=".65" stroke="#8a6c90"/>
      <text x="90" y="37">A</text><text x="210" y="37">B</text><text x="100" y="79">a</text><text x="146" y="79">b</text><text x="200" y="79">c</text></svg>
      <div class="row">${choices.map(([name],i)=>button(name,'small',`data-mode="${i}"`)).join('')}</div><p class="math" data-row-output aria-live="polite"></p>`;
    for(const control of example.querySelectorAll('button'))control.onclick=()=>{example.querySelector('[data-row-output]').textContent='{'+choices[Number(control.dataset.mode)][1](a,b).join(', ')+'}';};
    example.querySelector('button').click();
    return;
  }
  if(lesson.week===4) {
    const steps=euclid(42,30).steps;
    example.innerHTML='<p>Euclid’s algorithm on 42 and 30.</p>'+table(['Dividend','Divisor','Quotient','Remainder'],steps);
    return;
  }
  if(lesson.week===5) {
    example.innerHTML='<div class="proof-tree math"><div><span>P</span><span>P → Q</span></div><strong>Q</strong><small>Modus ponens</small></div>';
    return;
  }
  if(lesson.week===6) {
    const size=4;
    example.innerHTML=`<div class="square-proof" style="--grid:${size}">${Array.from({length:size*size},(_,i)=>`<i class="${i%size===size-1||Math.floor(i/size)===size-1?'new':''}"></i>`).join('')}</div>
      <p>The outer layer has 7 dots, so the 3² square grows to 4² by adding the next odd number.</p>`;
    return;
  }
  if(lesson.week===7) {
    example.innerHTML='<p>Each row choice pairs with every column choice. Here there are 2 × 3 outcomes.</p>'+
      table(['','Tea','Milk','Juice'],[['Cake','Cake + Tea','Cake + Milk','Cake + Juice'],['Bread','Bread + Tea','Bread + Milk','Bread + Juice']]);
    return;
  }
  if(lesson.week===9) {
    const vertices=['A','B','C','D'];
    const edges=[['A','B'],['B','C'],['C','D'],['D','A'],['A','C']];
    const points=[[25,24],[125,24],[125,107],[25,107]];
    const {degrees}=graph(vertices,edges);
    example.innerHTML=`<svg class="graph-mini" viewBox="0 0 150 130" aria-label="A square with diagonal A–C">
      ${edges.map(([a,b])=>`<line x1="${points[vertices.indexOf(a)][0]}" y1="${points[vertices.indexOf(a)][1]}" x2="${points[vertices.indexOf(b)][0]}" y2="${points[vertices.indexOf(b)][1]}"/>`).join('')}
      ${vertices.map((name,i)=>`<circle cx="${points[i][0]}" cy="${points[i][1]}" r="11"/><text x="${points[i][0]}" y="${points[i][1]+4}" text-anchor="middle">${name}</text>`).join('')}</svg>
      <p>${vertices.map(name=>`deg(${name}) = ${degrees[name]}`).join(' · ')}</p>`;
    return;
  }
  example.innerHTML=`<svg class="graph-mini" viewBox="0 0 180 140" aria-label="Hasse diagram of divisibility on 1, 2, 3, and 6">
    <path d="M88 24 36 71l52 47 54-47Z" fill="none"/><circle cx="88" cy="23" r="11"/><circle cx="36" cy="71" r="11"/><circle cx="142" cy="71" r="11"/><circle cx="88" cy="118" r="11"/>
    <g text-anchor="middle"><text x="88" y="27">6</text><text x="36" y="75">2</text><text x="142" y="75">3</text><text x="88" y="122">1</text></g>
    </svg><p>Read upward for divisibility. The route through 2 or 3 implies 1 divides 6.</p>`;
}

function table(heads,rows) {
  return `<div class="table-scroll"><table class="math"><thead><tr>${heads.map(value=>`<th scope="col">${escape(value)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row=>'<tr>'+row.map(value=>`<td>${escape(value)}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`;
}

import { grade, shuffle } from './questions.js';
import { seed } from './math/logic.js';
import { record } from './state.js';
import { button, escape, icon } from './ui.js';

const word = {
  numeric: 'Exact value', expression: 'Equivalent expression', 'set-builder': 'Describe a set', choice: 'Choose one', multi: 'Select every answer',
  order: 'Order the steps', match: 'Match the pairs', table: 'Fill the table',
};
const keypad = ['¬','∧','∨','→','↔','∀','∃','∈','∉','⊆','∪','∩','∅','≤','≥','≡','⊤','⊥'];
export const keys = (values = keypad) => `<div class="keypad" aria-label="Math symbols">${values.map(value=>button(value,'small math',`data-symbol="${escape(value)}"`)).join('')}</div>`;

export function bindKeys(root,input) {
  for (const key of root.querySelectorAll('[data-symbol]')) {
    key.onclick = ()=>{
      const start = input.selectionStart ?? input.value.length;
      input.setRangeText(key.dataset.symbol,start,input.selectionEnd ?? start,'end');
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.focus();
    };
  }
}

export function answerText(question,value) {
  if (!Array.isArray(value)) return String(value ?? 'No answer submitted');
  const lines = value.map((item,index)=>question.type==='match'? `${question.rows[index]} → ${item}` : item);
  return lines.join(question.type==='table'?' · ':question.type==='order'?' → ':', ');
}

export function controls(node, question, initial, changed) {
  let order = Array.isArray(initial) && initial.length === question.answer?.length ? [...initial] : null;
  const seeded = seed(question.id);
  const read = () => {
    if (question.type==='order') return [...order];
    if (question.type==='multi') return [...node.querySelectorAll('input:checked')].map(item=>item.value);
    if (question.type==='table' || question.type==='match') return [...node.querySelectorAll('select')].map(item=>item.value);
    if (question.type==='choice') return node.querySelector('input:checked')?.value ?? '';
    return node.querySelector('input,textarea')?.value ?? '';
  };
  const label = escape(question.prompt);

  if (['choice','multi'].includes(question.type)) {
    const choices = question.type==='choice' ? shuffle([question.answer,...question.alternatives],seeded) : question.options;
    node.innerHTML = `<div class="choices" role="group" aria-label="${label}">${choices.map(option=>`<label class="choice math">
      <input type="${question.type==='choice'?'radio':'checkbox'}" name="answer" value="${escape(option)}"
      ${Array.isArray(initial) ? initial.includes(option)?'checked':'' : initial===option?'checked':''}>
      <span>${escape(option)}</span></label>`).join('')}</div>`;
  } else if (question.type==='table') {
    node.innerHTML = `<div class="table-scroll"><table class="math"><thead><tr>${question.headings.map(item=>`<th scope="col">${escape(item)}</th>`).join('')}<th scope="col">Result</th></tr></thead>
      <tbody>${question.rows.map((row,index)=>`<tr>${row.map(item=>`<td>${escape(item)}</td>`).join('')}<td>
        <select aria-label="Result for row ${index+1}"><option value="">?</option>${['T','F'].map(item=>`<option ${initial?.[index]===item?'selected':''}>${item}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`;
  } else if (question.type==='match') {
    const choices = question.options ?? shuffle(question.answer,seeded);
    node.innerHTML = `<div class="matching">${question.rows.map((item,index)=>`<label class="field math"><span>${escape(item)}</span>
      <select><option value="">Choose…</option>${choices.map(value=>`<option ${initial?.[index]===value?'selected':''}>${escape(value)}</option>`).join('')}</select></label>`).join('')}</div>`;
  } else if (question.type==='order') {
    order ??= shuffle(question.answer,seeded);
    if (!initial && grade(question,order)) order.push(order.shift());
    let dragged = null;
    function draw(focus) {
      node.innerHTML = `<ol class="order-list">${order.map((item,index)=>`<li draggable="true" data-order="${index}"><span>${escape(item)}</span>
        <button type="button" aria-label="Move step ${index+1} up" data-move="-1" ${index===0?'disabled':''}>↑</button>
        <button type="button" aria-label="Move step ${index+1} down" data-move="1" ${index===order.length-1?'disabled':''}>↓</button></li>`).join('')}</ol>`;
      for (const item of node.querySelectorAll('li')) {
        const index = Number(item.dataset.order);
        item.ondragstart = event=>{ dragged=index; event.dataTransfer.setData('text/plain',String(index)); };
        item.ondragover = event=>event.preventDefault();
        item.ondrop = event=>{ event.preventDefault(); if (dragged!==null) move(dragged,index); dragged=null; };
        for (const control of item.querySelectorAll('button')) control.onclick = ()=>move(index,index+Number(control.dataset.move));
      }
      if (focus!==undefined) node.querySelector(`[data-order="${focus}"] button:not(:disabled)`)?.focus();
    }
    function move(from,to) {
      order.splice(to,0,order.splice(from,1)[0]);
      draw(to);
      changed?.(read());
    }
    draw();
  } else {
    node.innerHTML = question.type==='manual' ?
      `<label class="field"><span>Your written reasoning</span><textarea maxlength="6000" placeholder="You can write in plain text or LaTeX.">${escape(initial)}</textarea></label>${keys()}` :
      `<label class="field"><span>Your answer</span><input type="text" class="math" maxlength="400" value="${escape(initial)}" autocomplete="off" spellcheck="false"
        placeholder="${question.type==='numeric'?'e.g. 8 or 3/4':question.type==='set-builder'?'e.g. {x ∈ D : x ≥ 3}':'Enter a formula'}"></label>${question.type==='expression'?keys():question.type==='set-builder'?keys(['{','}','∈',':','≥','≤','≠']):''}`;
    const input = node.querySelector('textarea,input');
    if (question.type!=='numeric') bindKeys(node,input);
  }
  node.addEventListener('input',()=>changed?.(read()));
  return read;
}

export function mountQuestion(root,question,ctx,{ initial, remember = ()=>{}, next, label = 'Next question' } = {}) {
  const data = { given:null, attempts:0, hint:0, accepted:false, ...initial };
  const session = ctx.store.data;
  root.innerHTML = `<form class="quiz stack">
    <div class="quiz-top"><span class="eyebrow">${escape(word[question.type] ?? 'Question')}</span>
    <button type="button" class="icon-button bookmark" aria-pressed="${session.bookmarks.includes(question.id)}" aria-label="Bookmark question">${icon('bookmark',17)}</button></div>
    <h3 class="math question-prompt" tabindex="-1">${escape(question.prompt)}</h3><fieldset class="answer-fields"><legend class="visually-hidden">Answer</legend><div data-fields></div></fieldset>
    <div class="feedback-space" aria-live="polite"></div>
    <div class="row question-buttons"><button type="submit" class="button primary" data-check>Check answer</button>
      ${button('Get hint','secondary','data-hint disabled')}
      ${next?button(label,'primary','data-next hidden'):''}
    </div></form>`;
  const form = root.querySelector('form');
  const feedback = root.querySelector('.feedback-space');
  const hintButton = root.querySelector('[data-hint]');
  const advance = root.querySelector('[data-next]');
  const check = root.querySelector('[data-check]');
  const fields = root.querySelector('fieldset');
  const mark = root.querySelector('.bookmark');
  const read = controls(root.querySelector('[data-fields]'),question,data.given,value=>{
    data.given = value;
    remember(data);
  });

  function refresh(kind) {
    if (data.accepted || data.hint===3) {
      const solved = data.accepted;
      feedback.innerHTML = `<div class="feedback ${solved?'correct':'hint'}"><strong>${solved?'Correct':'Worked solution'}</strong>
        <p>${solved?'':`<span class="math">${escape(answerText(question,question.answer))}</span><br>`}${escape(question.explanation)}</p></div>`;
      check.hidden = true;
      hintButton.hidden = true;
      fields.disabled = true;
      if (advance) advance.hidden = false;
    } else if (data.hint) {
      feedback.innerHTML = `<div class="feedback hint"><strong>Hint ${data.hint}</strong><p>${escape(data.hint===1?question.hint:question.secondHint)}</p></div>`;
    } else if (kind==='incorrect' || data.attempts) {
      feedback.innerHTML = '<div class="feedback error"><strong>Try another answer.</strong> You can use a hint before trying again.</div>';
    }
    hintButton.disabled = data.attempts===0;
    hintButton.textContent = ['Get hint','Another hint','Show solution'][data.hint] ?? 'Solution shown';
  }

  mark.onclick = ()=>{
    if (session.bookmarks.includes(question.id)) session.bookmarks = session.bookmarks.filter(id=>id!==question.id);
    else session.bookmarks.push(question.id);
    mark.setAttribute('aria-pressed',String(session.bookmarks.includes(question.id)));
    ctx.save();
  };
  form.onsubmit = event=>{
    event.preventDefault();
    if (data.accepted || data.hint===3) return;
    const given = read();
    if (given === '' || given === null || Array.isArray(given) && (!given.length || given.includes(''))) {
      feedback.innerHTML = '<div class="feedback hint">Enter or select an answer first.</div>';
      return;
    }
    data.given = given;
    data.attempts++;
    data.accepted = grade(question,given);
    record(session, question, given, data.accepted);
    remember(data);
    ctx.save();
    ctx.play(data.accepted?'correct':'wrong');
    refresh('incorrect');
    if (data.accepted) advance?.focus();
  };
  hintButton.onclick = ()=>{
    data.hint++;
    remember(data);
    refresh();
    if (data.hint===3) advance?.focus();
  };
  if (advance) advance.onclick = ()=>next(data.accepted && data.attempts===1 && data.hint===0, data);
  refresh();
}

import { loadBank, sourceFor, weeks } from './course/index.js';
import { answerText, controls } from './exercise.js';
import { grade, shuffle } from './questions.js';
import { record, touch } from './state.js';
import { button, escape, header, icon, link, meter } from './ui.js';

const written = [
  [34,'Use equivalence laws to show ¬(P ∨ ¬Q) ≡ ¬P ∧ Q. Justify each step.',
    'Apply De Morgan’s law to obtain ¬P ∧ ¬¬Q. Then use double negation on Q. Look for a correct rule at each transformation and a statement of equivalence.'],
  [15,'Over the integers, explain why ∀x∃y (y > x) is true while ∃y∀x (y > x) is false.',
    'For the first claim, take any x and choose y=x+1. For the second, fix an arbitrary y and choose x=y, or x=y+1. The order determines whether the chosen y can depend on x.'],
  [39,'Prove that f: ℤ → ℤ with f(n)=2n+1 is injective. Decide whether it is surjective.',
    'Assume f(a)=f(b), then cancel 1 and divide by 2 to conclude a=b. A single missed codomain value proves failure of surjectivity. For example, 0 is even and cannot equal 2n+1 for an integer n.'],
  [48,'Find gcd(252, 105) with Euclid’s algorithm. Justify why replacing a pair with its divisor and remainder preserves its common divisors.',
    '252 = 2·105+42, 105 = 2·42+21, 42 = 2·21+0, so the GCD is 21. If a=bq+r then d dividing a and b divides r; if d divides b and r, it divides a. Both directions are required.'],
  [49,'Prove that for every integer n, if n² is odd then n is odd. State the proof method.',
    'The contrapositive is: if n is even, then n² is even. Write n=2k for an integer k, so n²=4k²=2(2k²), an even integer. This establishes the original implication.'],
  [7,'Prove by induction that 2 + 4 + … + 2n = n(n+1) for every positive integer n.',
    'Check n=1: 2=1·2. Assume the formula for k. Add 2(k+1), then factor k(k+1)+2(k+1)=(k+1)(k+2). Name the induction principle and the domain.'],
  [12,'A club has 20 chess members, 18 puzzle members, and 9 members in both. Explain why the total in at least one group is 29.',
    'Adding 20+18 counts the nine overlapping members twice. Subtract them once to obtain 29. Identify the union and intersection clearly in the argument.'],
  [24,'A test detects a condition with probability 9/10 when present and gives a false positive with probability 1/10. The condition has probability 1/5. Explain the probability that it is present after a positive test.',
    'The true-positive joint mass is 9/50. The false-positive mass is (4/5)(1/10)=4/50. Condition on the total positive mass 13/50, so the posterior probability is 9/13.'],
  [17,'A square has one diagonal. Decide whether the graph has a Hamiltonian cycle and an Eulerian circuit. Explain both answers.',
    'The outer square visits every vertex once and closes, so it is Hamiltonian. The diagonal makes its endpoints odd-degree, preventing a closed trail that uses every edge once.'],
  [20,'On {1,2,3,6}, consider divisibility. Describe the Hasse diagram and identify the least and greatest elements.',
    'The cover pairs are 1–2, 1–3, 2–6 and 3–6. Omit 1–6 because it follows through an intermediate element. 1 divides every member and 6 is divisible by every member.'],
];

function proof(week) {
  const [page,prompt,explanation]=written[week-1];
  return { id:'written-'+week, week, source:sourceFor(week,page), title:weeks[week-1].name, type:'manual', prompt, explanation, answer:'' };
}

function item(question,manual=false) {
  return {question,manual,marks:5,answer:null,flag:false};
}

const empty = answer => answer===null || answer==='' || Array.isArray(answer)&&(!answer.length||answer.includes(''));
const label = position => `${Math.floor(position/2)+1}${position%2?'b':'a'}`;
const time = ms => {
  const due=Math.max(0,Math.ceil(ms/1000));
  return `${Math.floor(due/60)}:${String(due%60).padStart(2,'0')}`;
};

export function show(ctx) {
  const data=ctx.store.data;
  let clock=0;
  let submitting=false;
  ctx.cleanup(()=>clearInterval(clock));
  if (data.exam) {
    if (data.exam.deadline && data.exam.deadline<=Date.now()) { submit(); return; }
    return session();
  }
  if (ctx.parts[0]==='results' && data.exams.length) return results(data.exams.at(-1));
  startMenu();

  function startMenu() {
    ctx.root.innerHTML=`${header('Exam preparation')}
      <div class="exam-setup stack"><section class="paper">
      <form class="stack"><div class="form-grid"><label class="field">Scope<select name="scope"><option value="all">Full mock · 60 marks</option>
      ${weeks.map(week=>`<option value="${week.number}">Week ${week.number} · ${escape(week.name)} · 30 marks</option>`).join('')}</select></label>
      <label class="field">Duration<select name="minutes"><option value="90">90 minutes</option><option value="60">60 minutes</option>
      <option value="30">30 minutes</option><option value="15">15 minutes</option><option value="0">Untimed</option></select></label></div>
      <small>Written answers are for self-review.</small>
      <button class="button primary" type="submit">Start examination ${icon('arrow',17)}</button><p role="status"></p></form></section>
      ${data.exams.length?`<details class="card"><summary>Exam history</summary><div class="stack">${data.exams.slice(-6).toReversed().map((exam,index)=>{
        const score=marks(exam);
        return `<button class="button secondary" type="button" data-history="${data.exams.length-1-index}">${new Date(exam.started).toLocaleDateString('en-GB')} · ${score.right}/${score.possible} auto-marked</button>`;
      }).join('')}</div></details>`:''}</div>`;
    for(const history of ctx.root.querySelectorAll('[data-history]'))history.onclick=()=>results(data.exams[Number(history.dataset.history)]);
    const form=ctx.root.querySelector('form');
    form.onsubmit=async event=>{
      event.preventDefault();
      const values=new FormData(form);
      const scope=values.get('scope');
      const minutes=Number(values.get('minutes'));
      const control=form.querySelector('button');
      control.disabled=true;
      try {
        const lessons=await loadBank(scope==='all'?weeks:weeks.filter(week=>week.number===Number(scope)));
        if(!ctx.current())return;
        const choices=shuffle(lessons.flatMap(lesson=>lesson.questions.filter(q=>q.difficulty==='independent')));
        const items=scope==='all'?[
          item(choices.find(q=>q.week===1)), item(choices.find(q=>q.week===2)),
          item(choices.find(q=>q.week===3)), item(choices.find(q=>q.week===4)),
          item(choices.find(q=>q.week===5)), item(proof(5),true),
          item(choices.find(q=>q.week===6)), item(choices.find(q=>q.week===7)),
          item(choices.find(q=>q.week===8)), item(choices.find(q=>q.week===9)),
          item(choices.find(q=>q.week===10)), item(proof(10),true),
        ]:[...choices.slice(0,2).map(q=>item(q)),item(proof(Number(scope)),true),...choices.slice(2,5).map(q=>item(q))];
        const now=Date.now();
        data.exam={items,deadline:minutes?now+minutes*60000:0,started:now,position:0,finished:false};
        ctx.save();
        session();
      } catch (error) { form.querySelector('[role=status]').textContent=error.message; }
      finally { control.disabled=false; }
    };
  }

  function session(focus=false) {
    clearInterval(clock);
    const exam=data.exam;
    if(!exam)return;
    const position=exam.position;
    const active=exam.items[position];
    const count=exam.items.filter(entry=>!empty(entry.answer)).length;
    const scored=exam.items.reduce((total,entry)=>total+entry.marks,0);
    ctx.root.innerHTML=`${header('Mock exam',`${scored} marks · Autosaved`)}
      <div class="layout-two exam-layout"><section class="paper stack exam-main">
      <div class="game-bar"><span>Question ${label(position)} · ${active.marks} marks</span><strong role="timer" id="exam-time">${exam.deadline?time(exam.deadline-Date.now()):'Untimed'}</strong></div>
      <h2 class="math" tabindex="-1">${escape(active.question.prompt)}</h2><div id="exam-controls"></div>
      ${active.manual?`<div class="row">${button('Preview LaTeX','small','data-preview')}</div><div id="latex-preview"></div>`:''}
      <div class="row">${button('Previous','secondary',`data-move="-1" ${position===0?'disabled':''}`)}
      ${button('Next part','primary',`data-move="1" ${position===exam.items.length-1?'disabled':''}`)}
      ${button(active.flag?'Remove flag':'Flag for review','small',`data-flag aria-pressed="${active.flag}"`)}</div></section>
      <aside class="paper stack"><h2>Questions</h2><p id="exam-count">${count}/${exam.items.length} answered</p>${meter(count,exam.items.length,'Exam questions answered')}
      <div id="exam-nav" class="row">${exam.items.map((entry,index)=>`<button type="button" class="button small" data-position="${index}" aria-current="${index===position?'step':'false'}"
        aria-label="Question ${label(index)}${entry.flag?', flagged':''}${!empty(entry.answer)?', answered':''}">${label(index)}${entry.flag?' ◇':''}</button>`).join('')}</div>
      ${button('Submit exam','primary','data-submit')}</aside></div>
      <dialog class="paper" id="exam-confirm"><form method="dialog" class="stack"><h2>Submit this exam?</h2><p id="exam-confirm-text"></p><div class="row">
      <button class="button" value="cancel">Keep working</button><button class="button primary" value="submit">Submit and mark</button></div></form></dialog>`;
    const form=ctx.root.querySelector('#exam-controls');
    const read=controls(form,active.question,active.answer,value=>{
      active.answer=value;
      const answered=exam.items.filter(entry=>!empty(entry.answer)).length;
      ctx.root.querySelector('#exam-count').textContent=`${answered}/${exam.items.length} answered`;
      ctx.root.querySelector('progress').value=answered;
      ctx.store.save();
    });
    const navigate=index=>{
      const value=read();
      if (active.question.type!=='order' || active.answer!==null) active.answer=value;
      exam.position=index;
      ctx.store.save();
      session(true);
    };
    for(const control of ctx.root.querySelectorAll('[data-move]'))control.onclick=()=>navigate(position+Number(control.dataset.move));
    for(const control of ctx.root.querySelectorAll('[data-position]'))control.onclick=()=>navigate(Number(control.dataset.position));
    ctx.root.querySelector('[data-flag]').onclick=()=>{
      active.flag=!active.flag;
      ctx.store.save();
      session(true);
    };
    const preview=ctx.root.querySelector('[data-preview]');
    if(preview)preview.onclick=async()=>{
      const target=ctx.root.querySelector('#latex-preview');
      const raw=form.querySelector('textarea').value;
      try {
        const [katex]=await Promise.all([import('katex'),import('katex/dist/katex.min.css')]);
        if(!target.isConnected)return;
        target.innerHTML=escape(raw).replace(/\\\((.+?)\\\)/gs,(_,math)=>katex.default.renderToString(math.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&'),{throwOnError:false,trust:false})).replaceAll('\n','<br>');
        if(!raw.includes('\\('))target.innerHTML='<p>Wrap inline maths in \\( … \\) for a rendered preview.</p>'+target.innerHTML;
      } catch { target.textContent=raw; }
    };
    const confirm=ctx.root.querySelector('#exam-confirm');
    ctx.root.querySelector('[data-submit]').onclick=()=>{
      ctx.root.querySelector('#exam-confirm-text').textContent=`${exam.items.filter(entry=>empty(entry.answer)).length} unanswered. Submitting reveals the corrections.`;
      confirm.returnValue='';
      confirm.onclose=()=>{ if(confirm.returnValue==='submit')submit(); };
      confirm.showModal();
    };
    if(exam.deadline) clock=setInterval(()=>{
      const left=exam.deadline-Date.now();
      if(left<=0)submit();
      else ctx.root.querySelector('#exam-time').textContent=time(left);
    },250);
    if(focus)ctx.root.querySelector('.exam-main h2').focus();
  }

  function submit() {
    if(submitting || !data.exam)return;
    submitting=true;
    clearInterval(clock);
    const exam=data.exam;
    for (const entry of exam.items) {
      if(!entry.manual&&!empty(entry.answer))record(data,entry.question,entry.answer,grade(entry.question,entry.answer));
    }
    exam.finished=true;
    data.exams=[...data.exams,exam].slice(-25);
    data.exam=null;
    data.xp+=40;
    touch(data);
    ctx.save();
    ctx.play('lesson');
    submitting=false;
    results(exam);
  }

  function results(exam) {
    clearInterval(clock);
    const score=marks(exam);
    const manual=exam.items.filter(entry=>entry.manual).reduce((total,entry)=>total+entry.marks,0);
    const missed=exam.items.filter(entry=>!entry.manual&&!grade(entry.question,entry.answer));
    const topics=new Map();
    for (const entry of missed) {
      const week=entry.question.week;
      topics.set(week,(topics.get(week)??0)+1);
    }
    const revision=[...topics].sort((a,b)=>b[1]-a[1]);
    ctx.root.innerHTML=`${header('Exam results',`${score.right} / ${score.possible} auto-marked · ${Math.round(score.right/score.possible*100)||0}%`)}
      <div class="layout-two exam-layout"><section class="paper stack"><h2>Marking and corrections</h2>
      <p>${manual} marks are written work for self-review. The percentage reflects the automatically marked parts.</p>
      ${exam.items.map((entry,index)=>`<details class="card"><summary>${label(index)} · Week ${entry.question.week} · ${entry.manual?'Manual review':(grade(entry.question,entry.answer)?entry.marks:0)+' / '+entry.marks}</summary>
        <div class="stack"><p class="math"><strong>${escape(entry.question.prompt)}</strong></p>
        <p>Your answer: ${escape(answerText(entry.question,entry.answer))}</p>
        ${entry.manual?'':`<p>Correct answer: ${escape(answerText(entry.question,entry.question.answer))}</p>`}
        <p>${entry.manual?'Marking guide: ':''}${escape(entry.question.explanation)}</p>
        ${entry.question.source?`<a href="${escape(entry.question.source.url)}">${escape(entry.question.source.label)}</a>`:''}</div></details>`).join('')}</section>
        <aside class="paper stack"><h2>Revision plan</h2>
          ${revision.length ? revision.map(([week,count])=>`<div><strong>${escape(weeks[week-1]?.name ?? 'Review')}</strong><p>${count} ${count===1?'part':'parts'} to review.</p>
          ${link('Practise week '+week,'practice/week-'+week,'small')}</div>`).join('') : '<p>All objective parts were correct. Read the written marking guides before your next mock.</p>'}
          ${button('New exam','primary','data-new')}</aside></div>`;
    ctx.root.querySelector('[data-new]').onclick=startMenu;
  }
}

function marks(exam) {
  return exam.items.reduce((result,entry)=>{
    if(!entry.manual){
      result.possible+=entry.marks;
      if(grade(entry.question,entry.answer))result.right+=entry.marks;
    }
    return result;
  },{right:0,possible:0});
}

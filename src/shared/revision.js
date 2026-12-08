import { button, escape, header, link } from './ui.js';
import { courseLabels, dueCounts } from './progress.js';
import { loadRevision, selectReview } from './revision-data.js';

const courses=[['all','Both courses'],['ioop2','IOOP2'],['af2','AF2']];
const types=[['','All types'],['choice','Choice'],['single','Single choice (Java)'],['multi','Multiple select'],['blank','Fill in code'],['fix','Code repair'],
  ['output','Output prediction'],['trace','Java trace'],['diagram','Object diagrams'],['order','Ordering'],['match','Matching'],['truefalse','True or false'],
  ['bug','Bug diagnosis'],['scenario','Java scenarios'],['construct','Code construction'],['mixed','Mixed Java exercise'],
  ['numeric','Exact value'],['expression','Expression'],['set-builder','Set-builder notation'],['table','Truth table']];

const filters=[['','All questions'],['due','Due now'],['wrong','Previously incorrect'],['new','Unattempted'],['marked','Bookmarked'],['weak','Weak topics']];
const options=(values,selected='')=>values.map(([value,label])=>`<option value="${value}" ${value===selected?'selected':''}>${label}</option>`).join('');
const stamp=(value,fallback)=>value?new Date(value).toLocaleDateString('en-GB'):fallback;

export async function show(ctx) {
  const scope=ctx.parts[0];
  if (scope==='mistakes') return showNotebook(ctx);
  if (scope==='mastery') {
    const {showMastery}=await import('./mastery.js');
    if (ctx.current()) return showMastery(ctx);
    return;
  }
  const due=dueCounts(ctx.store.data);
  ctx.root.innerHTML=`${header('Revision')}<div class="layout-two">
    <section class="paper"><h2>Build a revision round</h2><form class="stack">
      <div class="form-grid">
        <label class="field">Course<select name="course">${options(courses)}</select></label>
        <label class="field">Review filter<select name="progress">${options(filters,scope==='due'?'due':'')}</select></label>
        <label class="field">Round size<select name="count"><option>5</option><option>10</option><option>20</option></select></label>
      </div>
      <details class="card"><summary>More filters</summary><div class="form-grid">
        <label class="field">Week<select name="week">${options([['','All weeks'],...Array.from({length:11},(_,i)=>[i,i===0?'Java basics':'Week '+i])])}</select></label>
        <label class="field">Topic<input name="topic" type="search" placeholder="e.g. graphs"></label>
        <label class="field">Subtopic<input name="subtopic" type="search" placeholder="e.g. paths"></label>
        <label class="field">Difficulty<select name="difficulty">${options([['','Any'],['guided','Guided'],['independent','Independent']])}</select></label>
        <label class="field">Question type<select name="type">${options(types)}</select></label>
      </div></details><button class="button primary" type="submit">Start revision</button><p role="status" data-review-feedback></p>
    </form></section>
    <section class="paper stack"><h2>Study queue</h2><p>${due.ioop2} Java questions and ${due.af2} AF2 questions due.</p>
      <div class="row">${link('Mistake notebook','revision/mistakes','secondary',false)}${link('Java practice','ioop2/revision','small',false)}
      ${link('AF2 practice','af2/practice','small',false)}${link('Topic mastery','revision/mastery','small',false)}</div></section>
    </div>`;
  const form=ctx.root.querySelector('form');
  const feedback=ctx.root.querySelector('[data-review-feedback]');
  form.onsubmit=async event=>{
    event.preventDefault();
    const filter=Object.fromEntries(new FormData(form));
    const submit=form.querySelector('button[type=submit]');
    submit.disabled=true;
    feedback.textContent='Loading questions…';
    try {
      const rows=await loadRevision(ctx.store.data,filter.course);
      const selected=selectReview(rows,filter,Number(filter.count));
      if (!ctx.current()) return;
      if (!selected.length) { feedback.textContent='No questions match those filters.'; return; }
      const {mountRound}=await import('./revision-round.js');
      if (ctx.current()) mountRound(ctx,selected);
    } catch (error) {
      if (ctx.current()) { console.error(error); feedback.textContent='Could not load those questions. Try again.'; }
    } finally { submit.disabled=false; }
  };
}

async function showNotebook(ctx) {
  const data=ctx.store.data;
  const [{answerText},{formatAnswer}]=await Promise.all([import('../af2/exercise.js'),import('../ioop2/ui/learning.js')]);
  const rows=(await loadRevision(data,'all',true)).toSorted((a,b)=>b.at-a.at);
  if (!ctx.current()) return;
  ctx.root.innerHTML=`<a class="course-back" href="#revision">← Revision</a>${header('Mistake notebook')}
    <label class="field reference-search">Course<select data-notebook-course>${options(courses)}</select></label>
    <div class="stack" data-notebook-entries></div>`;
  const select=ctx.root.querySelector('[data-notebook-course]');
  const entries=ctx.root.querySelector('[data-notebook-entries]');
  function draw() {
    const visible=rows.filter(row=>select.value==='all'||row.course===select.value);
    entries.innerHTML=visible.map((row,index)=>{
      const {question,mistake,course,topic,review}=row;
      const given=mistake.given;
      const format=course==='ioop2'?value=>formatAnswer(question,value):value=>answerText(question,value);
      return `<details class="card"><summary>${courseLabels[course]} · ${escape(question.prompt)}</summary>
        <div class="stack"><small>${escape(topic)} · ${mistake.count??mistake.misses} missed · Last attempt ${stamp(review?.attemptedAt||review?.at||row.at,'unknown')} · Review ${stamp(review?.due,'next session')}</small>
        <p><strong>Submitted</strong></p><pre class="answer-text">${escape(given===null||given===undefined?'No answer recorded':format(given))}</pre>
        <p><strong>Correct answer</strong></p><pre class="answer-text">${escape(format(question.answer))}</pre>
        <p>${escape(question.explanation)}</p><div>${button('Retry question','small',`data-notebook-retry="${index}"`)}</div></div></details>`;
    }).join('')||'<p class="paper">Missed questions will appear here after practice.</p>';
    for (const control of entries.querySelectorAll('[data-notebook-retry]')) control.onclick=async()=>{
      const {mountRound}=await import('./revision-round.js');
      if (ctx.current()) mountRound(ctx,[visible[Number(control.dataset.notebookRetry)]]);
    };
  }
  select.oninput=draw;
  draw();
}

import { loadBank, weeks } from './course/index.js';
import { answerText, mountQuestion } from './exercise.js';
import { generated, practiceBank, shuffle } from './questions.js';
import { mastery } from './state.js';
import { button, escape, header, icon, link, meter } from './ui.js';

export async function show(ctx) {
  const data = ctx.store.data;
  if (ctx.parts[0]==='retry') {
    const question = data.mistakes[ctx.parts[1]]?.question;
    if (question) return play(ctx,[question]);
  }
  const available = Object.values(data.mistakes).filter(item=>item.question).sort((a,b)=>b.at-a.at);
  const week = /^week-(\d+)$/.exec(ctx.parts[0])?.[1];
  const due = ctx.parts[0]==='due';
  ctx.root.innerHTML = `${header('Practice')}
    <div class="layout-two">
      <section class="paper"><h2>Build a round</h2><form id="practice-form" class="stack">
        <div class="form-grid">
          <label class="field">Week or lecture<select name="week"><option value="">All weeks</option>${weeks.map(topic=>`<option value="${topic.number}" ${Number(week)===topic.number?'selected':''}>${escape(topic.lectures)} · ${escape(topic.name)}</option>`).join('')}</select></label>
          <label class="field">Review filter<select name="filter"><option value="">Mixed</option><option value="due" ${due?'selected':''}>Due for review</option><option value="wrong">Previously incorrect</option><option value="new">Unattempted</option><option value="weak">Weak topics</option><option value="marked">Bookmarked</option></select></label>
          <label class="field">Round size<select name="count"><option>5</option><option>10</option><option>20</option></select></label>
        </div>
        <details class="card more-filters"><summary>More filters</summary><div class="form-grid">
          <label class="field">Subtopic<input type="search" name="topic" placeholder="e.g. induction"></label>
          <label class="field">Difficulty<select name="difficulty"><option value="">All</option><option>guided</option><option>independent</option></select></label>
          <label class="field">Question type<select name="type"><option value="">All</option>${[['choice','Choice'],['numeric','Exact value'],['expression','Expression'],['set-builder','Set-builder notation'],['multi','Multiple select'],['order','Ordering'],['match','Matching'],['table','Truth table']].map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label>
        </div></details>
        <button class="button primary" type="submit">Start practice ${icon('arrow',17)}</button><p role="status" id="practice-status"></p>
      </form></section>
      <section class="paper"><h2>Mistakes ${available.length?`<small>${available.length}</small>`: ''}</h2>
        ${available.length? `<div class="stack">${available.slice(0,15).map(({question,given,at,count})=>`<details class="card"><summary>${escape(question.prompt)}</summary>
          <div class="stack"><small>Week ${question.week} · ${new Date(at).toLocaleDateString('en-GB')} · ${count} ${count===1?'attempt':'attempts'} missed</small><p>Your answer: ${escape(answerText(question,given))}</p>
          <p>Correct answer: ${escape(answerText(question,question.answer))}</p><p>${escape(question.explanation)}</p>
          ${link('Retry question','practice/retry/'+question.id,'small')}</div></details>`).join('')}</div>` : '<p>No missed answers yet.</p>'}
      </section>
    </div>`;
  const form = ctx.root.querySelector('#practice-form');
  const status = ctx.root.querySelector('#practice-status');
  form.onsubmit = async event=>{
    event.preventDefault();
    const options = new FormData(form);
    const submit = form.querySelector('button');
    submit.disabled = true;
    try {
      const selected = options.get('week') ? weeks.filter(topic=>topic.number===Number(options.get('week'))) : weeks;
      const lessons = await loadBank(selected);
      if (!ctx.current()) return;
      const filter = options.get('filter');
      const query = options.get('topic').toLowerCase().trim();
      const all = practiceBank(lessons);
      const known = new Set(all.map(question=>question.id));
      for (const item of available) if (!known.has(item.question.id)) { all.push(item.question); known.add(item.question.id); }
      for (const id of data.bookmarks) {
        const match = /^gen-(\d+)-(\d+)-([\w-]+)$/.exec(id);
        if (match && !known.has(id) && Number(match[1])>=1 && Number(match[1])<=10) all.push(generated(+match[1],+match[2],match[3]));
      }
      const pool = all.filter(question=>{
        if (!selected.some(topic=>topic.number===question.week)) return false;
        if (options.get('type') && question.type!==options.get('type')) return false;
        if (options.get('difficulty') && question.difficulty!==options.get('difficulty')) return false;
        if (query && ![question.title,question.prompt,weeks[question.week-1]?.name].join(' ').toLowerCase().includes(query)) return false;
        const mark = data.marks[question.id];
        if (filter==='due') return mark && mark.due<=Date.now();
        if (filter==='wrong') return Boolean(data.mistakes[question.id]);
        if (filter==='new') return !mark;
        if (filter==='weak') return ['Learning','Practising'].includes(mastery(data,question.week));
        if (filter==='marked') return data.bookmarks.includes(question.id);
        return true;
      });
      if (!pool.length) {
        status.textContent = 'No questions match those filters.';
        return;
      }
      const round = shuffle(pool).sort((a,b)=>Number(data.marks[b.id]?.due<=Date.now())-Number(data.marks[a.id]?.due<=Date.now()));
      play(ctx,round.slice(0,Number(options.get('count'))));
    } catch {
      status.textContent = 'The question bank could not load. Try again.';
    } finally { submit.disabled = false; }
  };
}

function play(ctx,questions) {
  let index=0;
  const responses=questions.map(()=>({}));
  const done=response=>response.accepted||response.hint===3;
  ctx.root.innerHTML=`${header('Practice round')}<section class="paper game-stage stack"><div id="round-status"></div>
    <div id="practice-question"></div><div class="row round-navigation"></div></section>`;
  const stage=ctx.root.querySelector('#practice-question');
  const status=ctx.root.querySelector('#round-status');
  const nav=ctx.root.querySelector('.round-navigation');

  function draw(focus=false) {
    status.innerHTML=`<div class="lesson-label row"><strong>Question ${index+1} of ${questions.length}</strong>
      <small>Week ${questions[index].week}</small></div>${meter(responses.filter(done).length,questions.length,'Round progress')}`;
    nav.innerHTML=button('Previous question','secondary',index?'':'disabled')+
      button('Skip question','secondary',done(responses[index])?'hidden':'');
    nav.firstElementChild.onclick=()=>{index--;draw(true);};
    nav.lastElementChild.onclick=advance;
    mountQuestion(stage,questions[index],ctx,{
      initial:responses[index],
      remember:response=>{ responses[index]={...response}; nav.lastElementChild.hidden=done(response); },
      label:index===questions.length-1?'Finish round':'Next question',
      next:advance,
    });
    if (focus) stage.querySelector('.question-prompt').focus();
  }

  function advance() {
    if (index<questions.length-1) { index++;draw(true);return; }
    const pending=responses.findIndex(response=>!done(response));
    if (pending<0) { finish();return; }
    nav.replaceChildren();
    stage.innerHTML=`<div class="finish-card"><h2 tabindex="-1">Review unanswered questions</h2><div class="row">
      ${button('Review questions','primary','data-pending')}
      ${button('Finish with unanswered questions','secondary','data-finish')}</div></div>`;
    stage.querySelector('h2').focus();
    stage.querySelector('[data-pending]').onclick=()=>{index=pending;draw(true);};
    stage.querySelector('[data-finish]').onclick=finish;
  }

  function finish() {
    const score=responses.filter(item=>item.accepted&&item.attempts===1&&!item.hint).length;
    nav.replaceChildren();
    status.innerHTML=meter(questions.length,questions.length,'Round complete');
    stage.innerHTML=`<div class="finish-card"><h2 tabindex="-1">Round complete</h2>
      <p>${score} of ${questions.length} solved on the first try.</p>${link('Back to practice','practice','primary')}</div>`;
    stage.querySelector('h2').focus();
  }
  draw();
}

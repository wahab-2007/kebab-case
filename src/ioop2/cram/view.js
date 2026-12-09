import "./cram.css";
import { button, escape, header } from '../../shared/ui.js';
import { markGlossaryTerms, mountGlossaryTooltip } from '../ui/glossary.js';
import { createCodeBlock } from '../exercises/code.js';
import { orderedChoices } from './adapt.js';
import { showCheatSheet } from './cheat-sheet.js';
import { buildCramBank } from './bank.js';
import { explanationMarkup, reviewQuestionsMarkup } from './explanation.js';
import { bindCramMenu, menuMarkup } from './menu.js';
import { modes, planCram, priorLessonMisses } from './plan.js';
import { rulesMarkup } from './rules.js';
import { logCramAnswer } from './save.js';
import { verifiedSnapshotTrace } from './snapshots.js';
import { mountTrace } from './trace.js';
import { fixtures } from './fixtures/index.js';
import { attachFixtures } from './fixtures/model.js';
import { cramScore, createCramSession, moveCram, submitCram } from './session.js';

export function showCram(ctx,curriculum) {
  const surface=document.createElement('div');
  const root=document.createElement('div');
  surface.append(root);
  ctx.root.replaceChildren(surface);
  const hideDefinition=mountGlossaryTooltip(surface);
  const bank=buildCramBank(curriculum,attachFixtures(fixtures,curriculum));
  const questions=new Map(bank.map(question=>[question.id,question]));
  const save=ctx.store.data.ioop2;
  const progress=save.cram;
  let session;
  let timer;
  let stopTrace=()=>{};
  ctx.cleanup(()=>{stopClock();stopTrace();hideDefinition();});

  function stopClock() {
    clearInterval(timer);
    timer=undefined;
  }

  function store(study=false) {
    progress.active=session;
    if (study) ctx.save({study:true});
    else ctx.persist();
  }

  function start(options) {
    const queue=planCram(bank,{...options,history:progress.topics,lessons:priorLessonMisses(save.review,curriculum.exerciseIndex),avoid:progress.recent});
    if (!queue.length) return false;
    session=createCramSession(options.mode,queue,options.seconds);
    store();
    draw(true);
    return true;
  }

  function resume() {
    session=progress.active;
    const current=session.ids[session.position];
    session.ids=session.ids.filter(id=>questions.has(id));
    if (!session.ids.length) {progress.active=null;ctx.persist();menu();return;}
    session.position=Math.max(0,session.ids.indexOf(current));
    if (session.mode==='mock' && session.complete) result();
    else draw(true);
  }

  function menu() {
    stopClock();
    stopTrace();
    hideDefinition();
    root.onkeydown=null;
    const bookmarks=progress.bookmarks.filter(id=>questions.has(id));
    const misses=priorLessonMisses(save.review,curriculum.exerciseIndex);
    const topics=curriculum.ordered.filter(lesson=>lesson.week);
    const weakTopics=topics.map(lesson=>({title:lesson.title,weight:(progress.topics[lesson.id]?.weakness??0)+
        ((progress.topics[lesson.id]?.streak??0)>=2?0:misses[lesson.id]??0)}))
      .filter(topic=>topic.weight>0).sort((a,b)=>b.weight-a.weight).slice(0,3).map(topic=>topic.title);
    const weakness=weakTopics.length?'Recent topics to revisit · '+weakTopics.join(' · '):
      'Start with a mixed round. Weak Topics will adapt as you answer.';
    root.innerHTML=menuMarkup(bank,progress.active,bookmarks.map(id=>questions.get(id)),weakness,topics);
    bindCramMenu(root,{start,resume,bookmarks});
    root.querySelector('[data-cram-sheet]').onclick=()=>showCheatSheet(root,curriculum,{
      back:menu,
      practice:related=>start({mode:'learn',related}),
    });
  }

  function bindRulePractice() {
    for (const control of root.querySelectorAll('[data-rule-lesson]')) {
      control.onclick=()=>{
        if (session.complete || window.confirm('Start a new session for this topic? Your answer history will be saved.')) {
          start({mode:'learn',related:control.dataset.ruleLesson});
        }
      };
    }
  }

  function draw(focus=false) {
    stopClock();
    stopTrace();
    hideDefinition();
    if (session.complete&&!session.review) { result(); return; }
    if (!session.complete&&session.deadline&&Date.now()>=session.deadline) { finish();return; }
    const question=questions.get(session.ids[session.position]);
    const reply=session.replies[question.id];
    const mock=session.mode==='mock';
    const reveal=session.review||(!mock&&reply?.checked);
    const score=cramScore(session);
    const scriptedWalkthrough=question.steps?.length?{walkthrough:true,steps:question.steps.map(step=>({
      why:[step.label,step.state,step.description].filter(Boolean).join(' · '),state:{},
    }))}:null;
    const recording=reveal&&question.code?verifiedSnapshotTrace(question.id,question.code):null;
    const traceData=reveal?(question.trace??recording??scriptedWalkthrough):null;
    const choices=orderedChoices(question);
    const selected=reveal?(reply?.answer??[]):session.selection;
    root.innerHTML=`${header('Exam Cram',modes[session.mode].title)}
      <div class="row cram-status">
        <strong>Question ${session.position+1} of ${score.total}</strong>
        <span>${score.answered} answered · ${score.remaining} remaining</span>
        ${!mock||session.complete?`<span>Accuracy ${score.answered?Math.round(100*score.correct/score.answered)+'%':'—'}</span>`:''}
        ${session.deadline&&!session.complete?'<output data-cram-clock aria-label="Time remaining"></output>':''}
      </div>
      <section class="paper stack cram-question" aria-labelledby="cram-prompt">
        <p class="muted">Week ${question.week} · ${escape(question.topic)}</p>
        <h2 id="cram-prompt" tabindex="-1">${escape(question.prompt)}</h2>
        ${question.code?'<div data-cram-code></div>':''}
        ${question.diagram?`<pre class="q-diagram">${escape(question.diagram)}</pre>`:''}
        <form data-cram-form class="stack">
          <fieldset class="cram-options" ${reveal?'disabled':''}>
            <legend>${question.multi?'Select all correct answers':'Choose one answer'}</legend>
            ${choices.map((index,position)=>`<label class="cram-option"><input name="answer" type="${question.multi?'checkbox':'radio'}" value="${index}"
              ${selected.includes(index)?'checked':''}><span>${String.fromCharCode(65+position)}.</span><span>${escape(question.options[index].text)}</span></label>`).join('')}
          </fieldset>
          <div class="row">
            <button class="button primary" type="submit" ${reveal?'hidden':''} ${session.selection.length?'':'disabled'}>${mock?'Save answer':'Submit answer'}</button>
            ${button('Previous question','secondary',`data-cram-prev ${session.position?'':'disabled'}`)}
            ${button(reveal||reply?.checked?'Next question':'Skip question','secondary','data-cram-next')}
            ${!session.complete?button('Finish session','secondary','data-cram-finish'):button('Results','secondary','data-cram-results')}
            ${button(progress.bookmarks.includes(question.id)?'Remove bookmark':'Bookmark question','small',`data-cram-bookmark aria-pressed="${progress.bookmarks.includes(question.id)}"`)}
            ${reveal&&!mock&&!session.complete?button('Retry question','small','data-cram-retry'):''}
            ${button('Cram menu','small','data-cram-menu')}
          </div>
        </form>
        ${reveal?explanationMarkup(question,reply):''}
        ${traceData?'<div data-cram-trace></div>':''}
      </section>${rulesMarkup(session,questions)}`;
    bindRulePractice();
    if (question.code) root.querySelector('[data-cram-code]').append(createCodeBlock(question.code));
    const trace=root.querySelector('[data-cram-trace]');
    if (trace) stopTrace=mountTrace(trace,question.code,traceData);
    root.querySelector('[data-cram-example]')?.append(createCodeBlock(question.example.code));
    markGlossaryTerms(root.querySelector('.cram-explanation'));
    const form=root.querySelector('[data-cram-form]');
    form.oninput=()=>{
      session.selection=new FormData(form).getAll('answer').map(Number);
      form.querySelector('[type=submit]').disabled=!session.selection.length;
      store();
    };
    form.onsubmit=event=>{
      event.preventDefault();
      if (reveal) return;
      const answer=submitCram(session,question);
      if (!answer) return;
      if (!mock) logCramAnswer(progress,question,answer.correct);
      if (!mock) ctx.play(answer.correct?'correct':'wrong');
      store(!mock);
      draw();
      root.querySelector('[data-cram-next]').focus();
    };
    root.querySelector('[data-cram-prev]').onclick=()=>{
      saveMockSelection();
      if (moveCram(session,session.position-1)) {store();draw(true);}
    };
    root.querySelector('[data-cram-next]').onclick=()=>{
      saveMockSelection();
      if (moveCram(session,session.position+1)) {store();draw(true);}
      else if (session.complete) result();
      else if (mock) confirmFinish();
      else finish();
    };
    form.onkeydown=event=>{
      if (event.altKey||event.ctrlKey||event.metaKey||event.repeat) return;
      const choice=/^[1-8]$/.test(event.key)?form.querySelectorAll('input[name=answer]')[Number(event.key)-1]:null;
      if (choice&&!choice.disabled&&!reveal) {event.preventDefault();choice.click();}
    };
    const shortcuts=event=>{
      if (!form.isConnected||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||event.repeat||
          root.querySelector('dialog[open]')||event.target.closest?.('button,a,textarea,select,summary')) return;
      if (event.key==='Enter') {
        event.preventDefault();
        if (reveal||(mock&&reply?.checked&&session.selection.join()===reply.answer.join())) root.querySelector('[data-cram-next]').click();
        else if (session.selection.length) form.requestSubmit();
      }
      if (!form.contains(event.target)&&/^[1-8]$/.test(event.key)&&!reveal) {
        const choice=form.querySelectorAll('input[name=answer]')[Number(event.key)-1];
        if (choice) {event.preventDefault();choice.click();}
      }
    };
    root.onkeydown=shortcuts;
    const finishButton=root.querySelector('[data-cram-finish]');
    if (finishButton) finishButton.onclick=()=>{ if (mock) confirmFinish();else finish(); };
    const resultButton=root.querySelector('[data-cram-results]');
    if (resultButton) resultButton.onclick=result;
    const bookmark=root.querySelector('[data-cram-bookmark]');
    bookmark.onclick=()=>{
      const index=progress.bookmarks.indexOf(question.id);
      if (index>=0) progress.bookmarks.splice(index,1);
      else progress.bookmarks.push(question.id);
      bookmark.setAttribute('aria-pressed',String(index<0));
      bookmark.textContent=index>=0?'Bookmark question':'Remove bookmark';
      store();
    };
    const retry=root.querySelector('[data-cram-retry]');
    if (retry) retry.onclick=()=>{
      reply.checked=false;
      reply.answer=[];
      session.selection=[];
      store();
      draw(true);
    };
    root.querySelector('[data-cram-menu]').onclick=menu;
    if (focus) root.querySelector('#cram-prompt').focus();
    if (session.deadline&&!session.complete) startClock();
  }

  function saveMockSelection() {
    if (session.mode!=='mock'||session.complete||!session.selection.length) return;
    submitCram(session,questions.get(session.ids[session.position]));
    store();
  }

  function confirmFinish() {
    saveMockSelection();
    const notice=document.createElement('dialog');
    notice.className='paper';
    notice.innerHTML=`<form method="dialog" class="stack"><h2>Submit mock exam?</h2>
      <p>${cramScore(session).remaining} unanswered questions. Your score and explanations appear after submission.</p><div class="row">
      <button class="button" value="cancel">Keep going</button>
      <button class="button primary" value="submit">Submit mock exam</button></div></form>`;
    root.append(notice);
    notice.onclose=()=>{ if (notice.returnValue==='submit') finish();notice.remove(); };
    notice.showModal();
  }

  function startClock() {
    const clock=root.querySelector('[data-cram-clock]');
    const update=()=>{
      const seconds=Math.max(0,Math.ceil((session.deadline-Date.now())/1000));
      if (!seconds) {finish();return;}
      clock.textContent=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
    };
    timer=setInterval(update,1000);
    update();
  }

  function finish() {
    if (session.complete) {result();return;}
    saveMockSelection();
    if (session.mode==='mock'&&!session.recorded) {
      for (const id of session.ids) {
        if (session.replies[id]?.checked) logCramAnswer(progress,questions.get(id),session.replies[id].correct);
      }
      session.recorded=true;
    }
    session.complete=true;
    session.review=false;
    store(true);
    result();
  }

  function result() {
    stopClock();
    stopTrace();
    hideDefinition();
    const score=cramScore(session);
    root.innerHTML=`${header('Cram results')}<section class="paper stack">
      <p>${score.correct} of ${score.total} correct · ${score.remaining} unanswered</p>
      ${reviewQuestionsMarkup(session,questions)}
      <div class="row">${button('Back to Exam Cram','primary','data-cram-menu')}
        ${button('Review all answers','secondary','data-cram-all')}
        ${session.mode==='weak'?button('Continue weak-topic practice','secondary','data-cram-weak'):''}</div></section>${rulesMarkup(session,questions)}`;
    root.querySelector('[data-cram-menu]').onclick=menu;
    bindRulePractice();
    for (const control of root.querySelectorAll('[data-cram-review], [data-cram-all]')) control.onclick=()=>{
      session.review=true;
      moveCram(session,control.dataset.cramReview?session.ids.indexOf(control.dataset.cramReview):0);
      store();
      draw(true);
    };
    const weak=root.querySelector('[data-cram-weak]');
    if (weak) weak.onclick=()=>start({mode:'weak',count:18});
    root.querySelector('h1').focus({preventScroll:true});
  }
  menu();
}

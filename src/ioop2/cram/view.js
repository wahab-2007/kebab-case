import { button, escape, header } from '../../shared/ui.js';
import { createCodeBlock } from '../exercises/code.js';
import { buildCramBank } from './bank.js';
import { cramScore, createCramSession, moveCram, submitCram } from './session.js';

export function showCram(ctx,curriculum) {
  const root=ctx.root;
  const bank=buildCramBank(curriculum);
  const questions=new Map(bank.map(question=>[question.id,question]));
  let session;

  function start() {
    session=createCramSession('learn',bank);
    draw();
  }

  function menu() {
    root.innerHTML=`${header('Exam Cram')}<section class="paper stack">
      <p>Work through ${bank.length} Java questions from all nine weeks. Submit an answer to see the reasoning.</p>
      <div class="row">${button('Learn through MCQs','primary','data-cram-start')}</div></section>`;
    root.querySelector('[data-cram-start]').onclick=start;
  }

  function draw(focus=false) {
    if (session.complete) { result(); return; }
    const question=questions.get(session.ids[session.position]);
    const reply=session.replies[question.id];
    const score=cramScore(session);
    root.innerHTML=`${header('Exam Cram')}
      <div class="row cram-status">
        <strong>Question ${session.position+1} of ${score.total}</strong>
        <span>${score.answered} answered · ${score.remaining} remaining</span>
        <span>Accuracy ${score.answered?Math.round(100*score.correct/score.answered)+'%':'—'}</span>
      </div>
      <section class="paper stack cram-question" aria-labelledby="cram-prompt">
        <p class="muted">Week ${question.week} · ${escape(question.topic)}</p>
        <h2 id="cram-prompt" tabindex="-1">${escape(question.prompt)}</h2>
        ${question.code?'<div data-cram-code></div>':''}
        ${question.diagram?`<pre class="q-diagram">${escape(question.diagram)}</pre>`:''}
        <form data-cram-form class="stack">
          <fieldset class="cram-options" ${reply?.checked?'disabled':''}>
            <legend>${question.multi?'Select all correct answers':'Choose one answer'}</legend>
            ${question.options.map(({text},index)=>`<label class="cram-option"><input name="answer" type="${question.multi?'checkbox':'radio'}" value="${index}"
              ${session.selection.includes(index)?'checked':''}><span>${String.fromCharCode(65+index)}.</span><span>${escape(text)}</span></label>`).join('')}
          </fieldset>
          <div class="row">
            <button class="button primary" type="submit" ${reply?.checked?'hidden':''} ${session.selection.length?'':'disabled'}>Submit answer</button>
            ${button('Previous question','secondary',`data-cram-prev ${session.position?'':'disabled'}`)}
            ${button(reply?.checked?'Next question':'Skip question','secondary','data-cram-next')}
          </div>
        </form>
        ${reply?.checked?`<div class="feedback ${reply.correct?'':'error'}" role="status"><strong>${reply.correct?'Correct':'Incorrect'}</strong>
          <p>Correct answer: ${question.answer.map(index=>String.fromCharCode(65+index)+' — '+escape(question.options[index].text)).join(' · ')}</p>
          <p>${escape(question.explanation)}</p></div>`:''}
      </section>`;
    if (question.code) root.querySelector('[data-cram-code]').append(createCodeBlock(question.code));
    const form=root.querySelector('[data-cram-form]');
    form.oninput=()=>{
      session.selection=new FormData(form).getAll('answer').map(Number);
      form.querySelector('[type=submit]').disabled=!session.selection.length;
    };
    form.onsubmit=event=>{
      event.preventDefault();
      if (reply?.checked) return;
      const answer=submitCram(session,question);
      if (!answer) return;
      ctx.play(answer.correct?'correct':'wrong');
      draw();
      root.querySelector('[data-cram-next]').focus();
    };
    root.querySelector('[data-cram-prev]').onclick=()=>{moveCram(session,session.position-1);draw(true);};
    root.querySelector('[data-cram-next]').onclick=()=>{
      if (moveCram(session,session.position+1)) draw(true);
      else { session.complete=true; result(); }
    };
    if (focus) root.querySelector('#cram-prompt').focus({preventScroll:true});
  }

  function result() {
    const score=cramScore(session);
    root.innerHTML=`${header('Cram results')}<section class="paper stack">
      <p>${score.correct} of ${score.total} correct · ${score.remaining} unanswered</p>
      <div class="row">${button('Back to Exam Cram','primary','data-cram-menu')}</div></section>`;
    root.querySelector('[data-cram-menu]').onclick=menu;
    root.querySelector('h1').focus({preventScroll:true});
  }
  menu();
}

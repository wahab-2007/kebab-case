import { createCodeBlock, mountExercise } from '../exercises/index.js';
import { javaProseRenderer } from '../exercises/inline-code.js';
import { escape } from './shell.js';
import { markGlossaryTerms } from './glossary.js';
import { lessonInfo } from '../curriculum/lesson-info.js';
import { learningDraft, summarizeLearning } from './learning-draft.js';

export function launchLearning({ lesson, questions, title, kind, draft, finishLabel = 'Finish', ui }) {
  const total=questions.length;
  const session=learningDraft(questions,draft);
  let mounted;
  let disposed=false;

  ui.show(kind,title);
  const panel=ui.content;
  const dialog=panel.closest('#panel');
  const practice=lesson?mountLessonWorkspace(panel,lesson):panel;
  if (lesson) dialog?.classList.add('lesson-workspace-panel');
  paintQuestion();
  if (lesson && draft?.step>=0) focusQuestion();

  function paintQuestion() {
    mounted?.destroy();
    const {step,responses}=session;
    const exercise=questions[step];
    if (!exercise) return finish();
    const data=responses[exercise.id];
    const prose=javaProseRenderer(exercise.code,lesson?.example.code);
    const completed=Object.values(responses).filter(item=>item.accepted||item.hint===3).length;
    ui.sound('question');
    practice.innerHTML=`
      <div class="study-meter"><progress max="${total}" value="${completed}" aria-label="Questions completed"></progress><span>Question ${step+1} of ${total}</span></div>
      <div id="exercise-mount"></div>
      <p id="restored-answer" class="muted" ${data.accepted?'':'hidden'}>Answer checked.</p>
      <div class="answer-tools">
        <button class="button" id="previous-exercise" ${step?'':'disabled'}>Previous question</button>
        <button class="button" id="skip-exercise" ${data.accepted||data.hint===3?'hidden':''}>Skip question</button>
        <button class="button" id="hint-step">Get hint</button>
        <button class="button" id="bookmark-exercise">${ui.bookmarked(exercise.id)?'Remove bookmark':'Bookmark'}</button>
        <button class="button primary" id="next-exercise" ${data.accepted||data.hint===3?'':'disabled'}>${step===total-1?escape(finishLabel):'Continue'} <span aria-hidden="true">→</span></button>
      </div>
      <div class="hint-text" id="hint-text" hidden></div>`;

    const next=practice.querySelector('#next-exercise');
    const mark=practice.querySelector('#bookmark-exercise');
    const hint=practice.querySelector('#hint-step');
    const hintText=practice.querySelector('#hint-text');
    const skip=practice.querySelector('#skip-exercise');
    const feedback=practice.querySelector('#restored-answer');
    const mount=practice.querySelector('#exercise-mount');

    mounted=mountExercise(mount,exercise,{
      prose,showHint:false,initialAnswer:data.answer??undefined,
      onAnswer:answer=>{
        data.answer=answer;
        data.accepted=false;
        feedback.hidden=true;
        next.disabled=data.hint!==3;
        skip.hidden=data.hint===3;
        ui.save(session);
      },
      onCheck:result=>{
        if (lesson) markGlossaryTerms(mount.querySelector('.q-feedback'));
        if (data.accepted) return;
        data.tries++;
        data.accepted=result.correct;
        ui.onAnswer(exercise,result.correct,data.tries===1&&data.hint<3,data.answer);
        if (result.correct) {
          next.disabled=false;
          skip.hidden=true;
          ui.sound('correct');
          next.focus();
        } else ui.sound('incorrect');
        ui.save(session);
      },
    });
    if (lesson) markGlossaryTerms(mount.querySelector('.q-prompt'));


    hint.onclick=()=>{
      data.hint=Math.min(3,data.hint+1);
      if (data.hint===3 && data.tries===0) ui.onAnswer(exercise,false,false,data.answer);
      if (data.hint===3) skip.hidden=true;
      ui.sound('page');
      ui.save(session);
      drawHint();
    };
    mark.onclick=()=>{ mark.textContent=ui.bookmark(exercise.id)?'Remove bookmark':'Bookmark'; };
    practice.querySelector('#previous-exercise').onclick=()=>move(step-1);
    next.onclick=()=>advance();
    skip.onclick=()=>{ data.skipped=true; advance(); };
  }

  function move(index) {
    session.step=index;
    ui.save(session);
    paintQuestion();
    focusQuestion();
  }

  function advance() {
    if (session.step<total-1) { move(session.step+1); return; }
    const pending=questions.findIndex(({id})=>{
      const item=session.responses[id];
      return !item.accepted && item.hint!==3;
    });
    if (pending<0) { finish(); return; }
    ui.save(session);
    mounted?.destroy();
    mounted=undefined;
    practice.innerHTML=`<section class="finish-card"><h3 tabindex="-1">Review unanswered questions</h3>
      <p>You can go back to your saved answers or finish with unanswered questions.</p>
      <div class="row"><button class="button primary" data-review-pending>Review questions</button>
      <button class="button" data-finish-unanswered>Finish with unanswered questions</button></div></section>`;
    practice.querySelector('h3').focus();
    practice.querySelector('[data-review-pending]').onclick=()=>move(pending);
    practice.querySelector('[data-finish-unanswered]').onclick=finish;
  }

  function focusQuestion() {
    const prompt = practice.querySelector('.q-prompt');
    if (!prompt) return;
    if (lesson) {
      const pane = practice.parentElement;
      pane.scrollTop = 0;
      pane.scrollIntoView({ block: 'start', inline: 'nearest' });
    } else if (dialog) {
      dialog.scrollTop = 0;
    }
    prompt.tabIndex = -1;
    prompt.focus({ preventScroll: true });
  }

  function finish() {
    if (disposed) return;
    dispose();
    ui.finish(summarizeLearning(questions,session.responses));
  }

  function dispose() {
    disposed=true;
    mounted?.destroy();
    if (lesson) dialog?.classList.remove('lesson-workspace-panel');
  }

  return { dispose };
}

function mountLessonWorkspace(panel, lesson) {
  const prose = javaProseRenderer(lesson.example.code);
  const info=lessonInfo[lesson.week];
  panel.innerHTML = `
    <nav class="lesson-jumps" aria-label="Lesson sections">
      <button type="button" class="button compact" data-pane="lesson-explanation">Explanation</button>
      <button type="button" class="button compact" data-pane="lesson-practice">Practice</button>
    </nav>
    <div class="lesson-workspace">
      <section class="lesson-pane lesson-explanation" id="lesson-explanation" aria-labelledby="explanation-title" tabindex="0">
        <h3 class="lesson-pane-heading" id="explanation-title" tabindex="-1">Explanation</h3>
        <aside class="learning-objective"><strong>Learning objective</strong><p>${prose(lesson.objective)}</p></aside>
        ${walkthroughMarkup(lesson, prose)}
        <details class="worked-example" open><summary>Worked Java example</summary><div id="worked-code"></div>
        <p>${prose(lesson.example.note)}</p>
        ${lesson.example.mode === 'compile' ? '<small class="muted">Verified for compilation. This example needs a desktop display to demonstrate its window.</small>' :
          `<p><strong>Output</strong></p><pre class="q-code">${escape(lesson.example.output || '(no output)')}</pre>`}
        </details>
        ${lesson.practiceDetail ? `<aside class="practice-note"><strong>In practice</strong><p>${prose(lesson.practiceDetail)}</p></aside>` : ''}
        ${conceptNotesMarkup(lesson, prose)}
        ${info?`<details class="worked-example study-info"><summary>More info · ${escape(info[0])}</summary>
          <p>${prose(info[1])}</p><p><strong>Try this</strong> ${prose(info[2])}</p></details>`:''}
        <p class="lesson-source muted">Source reference · ${escape(lesson.source)}</p>
      </section>
      <section class="lesson-pane lesson-practice" id="lesson-practice" aria-labelledby="practice-title" tabindex="0">
        <h3 class="lesson-pane-heading" id="practice-title" tabindex="-1">Practice</h3>
        <div class="lesson-practice-content"></div>
      </section>
    </div>`;
  mountWorkedCode(panel.querySelector('#worked-code'), lesson.example.code);
  markGlossaryTerms(panel.querySelector('.lesson-explanation'));
  for (const control of panel.querySelectorAll('.lesson-jumps button')) {
    control.onclick = () => {
      const pane = panel.querySelector('#' + control.dataset.pane);
      pane.scrollIntoView({ block: 'start', inline: 'nearest' });
      pane.querySelector('h3').focus({ preventScroll: true });
    };
  }
  return panel.querySelector('.lesson-practice-content');
}

export function walkthroughMarkup(lesson, prose) {
  return `<div class="lesson-teach">${lesson.walkthrough.map(paragraph => `<p>${prose(paragraph)}</p>`).join('')}</div>`;
}

export function conceptNotesMarkup(lesson, prose) {
  if (lesson.walkthrough === lesson.steps) return '';
  return `<details class="worked-example concept-notes"><summary>Concept notes</summary>
    ${lesson.steps.map(step => `<p>${prose(step)}</p>`).join('')}
  </details>`;
}

function mountWorkedCode(container, source) {
  const block = createCodeBlock(source);
  const tools = document.createElement('div');
  tools.className = 'q-editor-tools';
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  const copy = document.createElement('button');
  copy.className = 'button compact';
  copy.type = 'button';
  copy.textContent = 'Copy code';
  tools.append(status, copy);
  container.append(block, tools);

  copy.addEventListener('click', async () => {
    status.textContent = '';
    try {
      await navigator.clipboard.writeText(source);
      status.textContent = 'Java code copied.';
    } catch {
      if (!block.isConnected) return;
      const selection = window.getSelection();
      if (!selection) {
        status.textContent = 'Select the code and copy it manually.';
        return;
      }
      const code = block.querySelector('code');
      code.parentElement.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(code);
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Code selected. Copy it using your device’s copy command.';
    }
  });
}

export function resultsMarkup(summary, nextLabel, reviewRows = '') {
  return `
    <div class="stats-grid results">
      <div class="tile"><small>Score</small><strong class="big">${summary.score} / ${summary.total}</strong></div>
      <div class="tile"><small>First-attempt accuracy</small><strong class="big">${Math.round(100 * summary.firstCorrect / summary.total)}%</strong></div>
    </div>
    ${reviewRows}
    <div class="panel-actions">
      ${nextLabel ? `<button class="button primary" data-action="next">${escape(nextLabel)} <span aria-hidden="true">→</span></button>` : ''}
      <button class="button" data-action="close">Course route</button>
    </div>`;
}

export function formatAnswer(exercise, answer = exercise.answer) {
  const { options, pairs, type } = exercise;
  if (answer === null) return 'No answer submitted';
  if (type === 'match' && Array.isArray(answer)) {
    return answer.map((index, position) => options[position] + ' → ' + (pairs[index] ?? '(unmatched)')).join('\n');
  }
  if (Array.isArray(answer) && options) return answer.map(index => options[index]).join(type === 'construct' ? ' ' : '\n');
  if (Array.isArray(answer)) return answer.map((value, index) => 'Blank ' + (index + 1) + ' · ' + value).join('\n');
  if (typeof answer === 'number' && options) return options[answer];
  if (typeof answer === 'boolean') return answer ? 'True' : 'False';
  return answer || '(no output)';
}

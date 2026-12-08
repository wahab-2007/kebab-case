import { button, meter } from '../shared/ui.js';
import { gradeExercise, mountExercise } from './exercises/index.js';

export function assessmentDraft(key,questions,seconds=0,now=Date.now()) {
  return {key,questions:questions.map(item=>item.id),answers:questions.map(()=>null),position:0,
    flags:questions.map(()=>false),deadline:seconds?now+seconds*1000:0};
}
export function gradeAssessment(questions,answers) {
  const results=questions.map((question,index)=>{
    const answer=answers[index]??null;
    const correct=gradeExercise(question,answer).correct;
    return {id:question.id,answer,correct,first:correct,tries:answer===null?0:1,revealed:false};
  });
  const score=results.filter(result=>result.correct).length;
  return {total:results.length,score,firstCorrect:score,attempts:results.filter(result=>result.tries).length,revealed:0,results};
}

export function mountAssessment(root,questions,draft,{persist,onAnswer,onFinish}) {
  let exercise;
  let clock;
  let closed=false;
  const count=questions.length;
  draft.position=Math.max(0,Math.min(count-1,draft.position));
  root.innerHTML=`<div class="stack">
    <p class="muted">Each question is worth one mark. Curated answers are marked when you submit.</p>
    <div class="row" aria-label="Assessment controls">
      ${draft.deadline?'<strong role="timer" data-assessment-time></strong>':''}
      <p data-assessment-count></p>
      ${button('Submit assessment','primary','data-assessment-submit')}</div>
    <nav class="row" aria-label="Assessment questions" data-assessment-nav></nav>
    <div data-assessment-question></div>
    <div class="row"><button class="button" data-assessment-back>Previous question</button>
      <button class="button" data-assessment-flag>Flag question</button><button class="button" data-assessment-forward>Next question</button></div>
    <dialog class="paper" aria-labelledby="java-submit-title"><form method="dialog" class="stack"><h2 id="java-submit-title">Submit assessment?</h2>
      <p data-assessment-confirm-text></p><div class="row"><button class="button" value="cancel">Keep studying</button><button class="button primary" value="submit">Submit and mark</button></div>
    </form></dialog>
  </div>`;
  const nav=root.querySelector('[data-assessment-nav]');
  const dial=root.querySelector('dialog');
  const holder=root.querySelector('[data-assessment-question]');
  const back=root.querySelector('[data-assessment-back]');
  const forward=root.querySelector('[data-assessment-forward]');
  const flag=root.querySelector('[data-assessment-flag]');

  function status() {
    const answered=draft.answers.filter(value=>value!==null).length;
    root.querySelector('[data-assessment-count]').textContent=answered+' of '+count+' answered';
    nav.innerHTML=questions.map((_,i)=>button(String(i+1),'small',
      `data-assessment-index="${i}" aria-current="${i===draft.position?'step':'false'}" aria-label="Question ${i+1}${draft.flags[i]?', flagged':''}${draft.answers[i]!==null?', answered':''}"`)).join('');
    flag.setAttribute('aria-pressed',String(draft.flags[draft.position]));
    flag.textContent=draft.flags[draft.position]?'Remove flag':'Flag question';
    back.disabled=draft.position===0;
    forward.disabled=draft.position===count-1;
  }

  function draw(focus=false) {
    exercise?.destroy();
    const index=draft.position;
    exercise=mountExercise(holder,questions[index],{exam:true,initialAnswer:draft.answers[index],onAnswer:value=>{
      draft.answers[index]=exercise.canSubmit()?value:null;
      status();
      persist();
    }});
    status();
    if (focus) {
      const prompt=holder.querySelector('.q-prompt');
      prompt.tabIndex=-1;
      prompt.focus({preventScroll:true});
    }
  }

  function select(index) { draft.position=index;persist();draw(true); }
  nav.onclick=event=>{
    const target=event.target.closest('[data-assessment-index]');
    if (target) select(Number(target.dataset.assessmentIndex));
  };
  back.onclick=()=>select(draft.position-1);
  forward.onclick=()=>select(draft.position+1);
  flag.onclick=()=>{draft.flags[draft.position]=!draft.flags[draft.position];persist();status();};
  root.querySelector('[data-assessment-submit]').onclick=()=>{
    const missing=draft.answers.filter(value=>value===null).length;
    dial.querySelector('[data-assessment-confirm-text]').textContent=missing?`${missing} unanswered questions receive zero marks.`:'Your marked results will appear next.';
    dial.returnValue='';
    dial.showModal();
  };
  dial.onclose=()=>{ if (dial.returnValue==='submit') finish(); };

  function dispose() {
    closed=true;
    clearInterval(clock);
    exercise?.destroy();
  }
  function finish() {
    if (closed) return;
    dispose();
    const summary=gradeAssessment(questions,draft.answers);
    summary.results.forEach((result,index)=>{
      if (result.tries) onAnswer(questions[index],result.correct,true,result.answer);
    });
    onFinish(summary);
  }
  function tick() {
    const left=Math.max(0,Math.ceil((draft.deadline-Date.now())/1000));
    if (!left) { finish(); return; }
    root.querySelector('[data-assessment-time]').textContent=`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')} remaining`;
  }
  draw();
  if (draft.deadline) { clock=setInterval(tick,250); queueMicrotask(()=>{if(!closed)tick();}); }
  return {dispose};
}

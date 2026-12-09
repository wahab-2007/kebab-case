import { button, escape } from '../../shared/ui.js';
import { orderedChoices } from './adapt.js';

export function optionFeedback(question,index) {
  const option=question.options[index];
  if (option.detail) return option.detail;
  const answer=question.answer.map(key=>question.options[key].text).join(' · ');
  const rule=question.explanation;
  if (question.answer.includes(index)) return rule;
  if (question.outcome==='compile') return 'This option assumes the code can run. '+rule;
  if (question.outcome==='runtime') return 'This option misses the failure after execution starts. '+rule;
  return `Compare with “${answer}”. ${rule}`;
}

export function explanationMarkup(question,reply) {
  const choices=orderedChoices(question);
  const correct=question.answer.map(index=>String.fromCharCode(65+choices.indexOf(index))+' — '+escape(question.options[index].text)).join(' · ');
  const terms=question.concepts.slice(0,3);
  const focus=question.trace?null:question.hint || question.notes?.[0];
  return `<div class="feedback ${reply?.correct?'':'error'}" role="status">
      <strong>${reply?.checked?(reply.correct?'Correct':'Incorrect'):'Unanswered'}</strong>
      <p>Correct answer: ${correct}</p><p>${escape(question.explanation)}</p>
    </div>
    <details class="card cram-explanation" open>
      <summary>Step-by-step explanation</summary>
      <div class="stack">
        <div><h3>What to look for</h3><p>${escape(terms.join(' · ')||question.topic)}</p></div>
        <ol>
          ${focus?`<li>${escape(focus)}</li>`:''}
          ${question.trace?.steps.map(step=>`<li><strong>Line ${step.line}</strong> ${escape(step.why)}</li>`).join('')??''}
          ${question.steps?.map(step=>`<li><strong>${escape(step.label)}</strong> ${escape(step.state)} ${escape(step.description??'')}</li>`).join('')??''}
          <li>${escape(question.explanation)}</li>
        </ol>
        <p><strong>Remember</strong> ${escape(question.rule||question.notes?.[0]||question.explanation)}</p>
        <details><summary>Why each choice fits or misses</summary>
          <ul>${choices.map((index,position)=>`<li><strong>${String.fromCharCode(65+position)} · ${escape(question.options[index].text)}</strong>
            <p>${escape(optionFeedback(question,index))}</p></li>`).join('')}</ul>
        </details>
        ${!question.code&&question.example?.code?`<details><summary>Related Java example</summary>
          <div data-cram-example></div><p>${escape(question.example.note)}</p></details>`:''}
      </div>
    </details>`;
}

export function reviewQuestionsMarkup(session,lookup) {
  const missed=session.ids.filter(id=>!session.replies[id]?.correct);
  if (!missed.length) return '<p>Every question was correct.</p>';
  return `<h2>Questions to review</h2><ol class="cram-review-list">${missed.map(id=>{
    const question=lookup.get(id);
    return `<li><span>${escape(question.prompt)} · ${session.replies[id]?.checked?'Incorrect':'Unanswered'}</span>
      ${button('Review question','small',`data-cram-review="${id}"`)}</li>`;
  }).join('')}</ol>`;
}

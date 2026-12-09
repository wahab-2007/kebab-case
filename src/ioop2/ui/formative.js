import { button, escape, link } from '../../shared/ui.js';
import { createCodeSnippet } from '../exercises/code.js';
import { javaProseRenderer } from '../exercises/inline-code.js';
import { resultsMarkup } from './learning.js';

export function formativeListMarkup(quizzes) {
  return `<p class="intro">Take a formative quiz and review the answer key and explanations after you submit.</p>
    <div class="rows">${quizzes.map(quiz=>`<article class="tile stack">
      <h2>${escape(quiz.title)} · ${escape(quiz.topic)}</h2>
      <p>Week ${quiz.week} · ${quiz.questions.length} questions</p>
      <div>${link('Open '+quiz.title,'ioop2/formative/'+quiz.id)}</div>
    </article>`).join('')}</div>`;
}

export function formativeIntroMarkup(quiz,resume) {
  return `<div class="stack"><p class="intro">${quiz.questions.length} questions · One mark each · Untimed</p>
    <p>Select every correct option on questions with multiple answers. Marking and worked explanations appear after submission.</p>
    <div class="panel-actions">${button((resume?'Resume ':'Start ')+quiz.title,'primary','data-formative-start')}
      ${link('All formative quizzes','ioop2/formative','secondary',false)}</div></div>`;
}

export function showFormativeResults(root,quiz,summary,retry) {
  const solutions=quiz.questions.map((question,index)=>{
    const result=summary.results[index];
    const snippets = question.snippets ?? [];
    const prose = javaProseRenderer(...[...snippets, ...(question.examples ?? [])].map(example => example.code));
    const marked=result.correct?'Correct':result.answer===null?'Unanswered':'Incorrect';
    const correct=Array.isArray(question.answer)?question.answer:[question.answer];
    const given=result.answer===null?[]:Array.isArray(result.answer)?result.answer:[result.answer];
    return `<article class="tile stack formative-review">
      <h2>Question ${index+1} · ${marked}</h2>
      <p>${prose(question.prompt)}</p>
      ${snippets.length?`<div class="stack" data-formative-original="${index}"></div>`:''}
      <p><strong>Correct answer</strong> ${correct.map(choice=>prose(question.options[choice])).join(' · ')}</p>
      <p><strong>Your answer</strong> ${given.length?given.map(choice=>prose(question.options[choice])).join(' · '):'No answer submitted'}</p>
      <p>${prose(question.explanation)}</p>
      <ul class="stack">${question.options.map((option,choice)=>`<li><strong>${prose(option)}</strong><p>${prose(question.feedback[choice])}</p></li>`).join('')}</ul>
      ${question.concepts?`<h3>How the override works</h3><dl class="stack">${question.concepts.map(([term,definition])=>
        `<div><dt><strong>${prose(term)}</strong></dt><dd>${prose(definition)}</dd></div>`).join('')}</dl>`:''}
      ${question.examples?.length?`<div class="stack"><h3>Worked example</h3><div class="stack" data-formative-example="${index}"></div></div>`:''}
      ${question.output?`<div><h3>Output from ${prose(question.call)}</h3><pre class="q-code">${escape(question.output)}</pre></div>`:''}
    </article>`;
  }).join('');
  const actions=`<div class="panel-actions">${button('Try '+quiz.title+' again','primary','data-formative-retry')}
    ${link('All formative quizzes','ioop2/formative','secondary',false)}</div>`;
  root.innerHTML=resultsMarkup(summary,null,actions+`<div class="stack">${solutions}</div>`);
  root.querySelector('[data-formative-retry]').onclick=retry;
  for (const [index, question] of quiz.questions.entries()) {
    for (const snippet of question.snippets ?? []) {
      root.querySelector(`[data-formative-original="${index}"]`).append(createCodeSnippet(snippet));
    }
    for (const example of question.examples ?? []) {
      root.querySelector(`[data-formative-example="${index}"]`).append(createCodeSnippet(example));
    }
  }
}

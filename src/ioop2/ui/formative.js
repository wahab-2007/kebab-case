import { button, escape, link } from '../../shared/ui.js';
import { createCodeSnippet } from '../exercises/code.js';
import { gradeExercise, mountExercise } from '../exercises/index.js';
import { javaProseRenderer } from '../exercises/inline-code.js';
import { createFormativeAttempt, decodeFormativeAnswer, encodeFormativeAnswer, finishFormativeAttempt,
  formativeSummary, readFormativeProgress } from '../formative-progress.js';
import { resultsMarkup } from './learning.js';

const backLink = () => link('All formative quizzes', 'ioop2/formative', 'secondary', false);

export function formativeListMarkup(quizzes, saved) {
  return `<p class="intro">Choose a formative quiz and review the answers as you go.</p>
    <div class="rows">${quizzes.map(quiz => {
      const { best, draft } = readFormativeProgress(quiz, saved[quiz.id]);
      return `<article class="tile stack">
        <h2>${escape(quiz.title)} · ${escape(quiz.topic)}</h2>
        <p>Week ${quiz.week} · ${quiz.questions.length} questions</p>
        <p>${best === null ? (draft ? 'In progress · Best score —' : 'Ready to start · Best score —')
          : `Completed · Best score ${best} / ${quiz.questions.length}`}</p>
        <div>${link((draft ? 'Resume ' : best === null ? 'Start ' : 'Retry ') + quiz.title, 'ioop2/formative/' + quiz.id)}</div>
      </article>`;
    }).join('')}</div>`;
}

function answerText(question, answer, prose) {
  if (answer === null) return 'No answer submitted';
  if (question.type === 'match') return answer.map((pair, index) => `${prose(question.options[index])} → ${prose(question.pairs[pair])}`).join(' · ');
  return (Array.isArray(answer) ? answer : [answer]).map(index => prose(question.options[index]))
    .join(question.type === 'order' ? ' → ' : ' · ');
}

function appendSolution(root, question, result, index, showOriginal = false) {
  const snippets = question.snippets ?? [];
  const examples = question.examples ?? [];
  const prose = javaProseRenderer(question.code, ...[...snippets, ...examples].map(example => example.code));
  const status = result.correct ? 'Correct' : result.answer === null ? 'Unanswered' : 'Incorrect';
  const correct = [].concat(question.answer);
  const chosen = result.answer === null ? [] : [].concat(result.answer);
  const evaluate = (choice, expected) => question.type === 'match' ? chosen[choice] === expected :
    question.type === 'order' ? chosen[correct.indexOf(choice)] === choice : chosen.includes(choice);
  const review = document.createElement('article');
  review.className = 'tile stack formative-review';
  review.innerHTML = `<h2>Question ${index + 1} · ${status}</h2>
    ${showOriginal ? `<p>${prose(question.prompt)}</p><div class="stack" data-original></div>` : ''}
    <p><strong>Correct answer</strong> ${answerText(question, question.answer, prose)}</p>
    <p><strong>Your answer</strong> ${answerText(question, result.answer, prose)}</p>
    <p>${prose(question.explanation)}</p>
    <ul class="stack">${question.options.map((option, choice) => {
      const expected = question.type === 'match' ? question.answer[choice] : choice;
      const fixed = ['order', 'match'].includes(question.type);
      const isCorrect = fixed || correct.includes(choice);
      const matched = evaluate(choice, expected);
      const selected = fixed ? chosen.length > 0 : matched;
      const label = fixed ? (matched ? 'Correctly placed' : 'Needs correction') :
        isCorrect ? (selected ? 'Correct selection' : 'Correct option') : selected ? 'Incorrect selection' : 'Incorrect option';
      const tone = isCorrect && (!fixed || matched) ? 'correct' : selected ? 'incorrect' : '';
      const display = question.type === 'match' ? prose(option) + ' → ' + prose(question.pairs[expected]) : prose(option);
      return `<li class="formative-option" data-mark="${tone}"><strong>${display}</strong> <small>${label}</small>
        <p>${prose(question.feedback[choice])}</p></li>`;
    }).join('')}</ul>
    ${question.clarification ? `<div class="practice-note"><strong>Technical clarification</strong><p>${prose(question.clarification)}</p></div>` : ''}
    ${question.lines ? `<h3>Code walkthrough</h3><dl class="stack">${question.lines.map(([line, note]) =>
      `<div><dt>${prose(line)}</dt><dd>${prose(note)}</dd></div>`).join('')}</dl>` : ''}
    ${question.concepts ? `<h3>${escape(question.conceptsTitle ?? 'Key concepts')}</h3><dl class="stack">${question.concepts.map(([term, definition]) =>
      `<div><dt><strong>${prose(term)}</strong></dt><dd>${prose(definition)}</dd></div>`).join('')}</dl>` : ''}
    ${examples.length ? '<div class="stack"><h3>Worked example</h3><div class="stack" data-examples></div></div>' : ''}
    ${question.output ? `<div><h3>Output from ${prose(question.call)}</h3><pre class="q-code">${escape(question.output)}</pre></div>` : ''}`;
  if (showOriginal) {
    const original = review.querySelector('[data-original]');
    for (const snippet of snippets) original.append(createCodeSnippet(snippet));
    if (question.code) original.append(createCodeSnippet({ title: 'Java snippet', code: question.code }));
  }
  for (const example of examples) review.querySelector('[data-examples]').append(createCodeSnippet(example));
  root.append(review);
}

export function mountFormativeQuiz(root, quiz, { progress, persist, show, mark, markTerms }) {
  const record = readFormativeProgress(quiz, progress[quiz.id]);
  progress[quiz.id] = record;
  const title = quiz.title + ' · ' + quiz.topic;
  let attempt;

  function start(retry = false) {
    attempt = record.draft ?? createFormativeAttempt(quiz, retry ? Object.keys(record.missed) : []);
    record.draft = attempt;
    show(title, true);
    persist();
    draw();
  }

  function draw() {
    const question = quiz.questions.find(({ id }) => id === attempt.ids[attempt.position]);
    const index = quiz.questions.indexOf(question);
    const done = Object.hasOwn(attempt.submitted, question.id);
    const last = attempt.position === attempt.ids.length - 1;
    root.innerHTML = `<div class="stack">
      <p>Question ${attempt.position + 1} of ${attempt.ids.length} · ${Object.keys(attempt.submitted).length} submitted</p>
      <div data-formative-question></div>
      <div data-formative-feedback aria-live="polite"></div>
      <div class="panel-actions">
        ${button('Previous question', 'secondary', `data-formative-prev ${attempt.position ? '' : 'disabled'}`)}
        ${done ? button(last ? 'See results' : 'Next question', 'primary', 'data-formative-next') :
          button('Submit answer', 'primary', 'data-formative-submit disabled')}
        ${backLink()}
      </div>
    </div>`;
    const mount = root.querySelector('[data-formative-question]');
    const check = root.querySelector('[data-formative-submit]');
    const exercise = mountExercise(mount, question, {
      exam: true,
      initialAnswer: decodeFormativeAnswer(question, (done ? attempt.submitted : attempt.selection)[question.id]),
      onAnswer(answer) {
        if (!check) return;
        attempt.selection[question.id] = encodeFormativeAnswer(question, answer);
        check.disabled = !canSubmit();
        persist();
      },
    });
    const canSubmit = () => question.type === 'order' || exercise.canSubmit();
    const prompt = mount.querySelector('.q-prompt');
    prompt.tabIndex = -1;
    prompt.focus();
    const feedback = root.querySelector('[data-formative-feedback]');
    if (done) {
      const controls = mount.querySelector('.q-input');
      controls.inert = true;
      const answer = decodeFormativeAnswer(question, attempt.submitted[question.id]);
      appendSolution(feedback, question, { answer, correct: gradeExercise(question, answer).correct }, index);
      markTerms(feedback);
    }
    root.querySelector('[data-formative-prev]').onclick = () => { attempt.position--; persist(); draw(); };
    const next = root.querySelector('[data-formative-next]');
    if (next) next.onclick = () => {
      if (last) {
        const summary = finishFormativeAttempt(quiz, record, attempt);
        persist();
        results(summary);
      } else { attempt.position++; persist(); draw(); }
    };
    if (check) {
      check.disabled = !canSubmit();
      check.onclick = () => {
        if (!canSubmit() || Object.hasOwn(attempt.submitted, question.id)) return;
        const answer = exercise.getAnswer();
        attempt.submitted[question.id] = encodeFormativeAnswer(question, answer);
        mark(question, gradeExercise(question, answer).correct, answer);
        draw();
        const heading = root.querySelector('[data-formative-feedback] h2');
        heading.tabIndex = -1;
        heading.focus();
      };
    }
  }

  function results(summary) {
    show(quiz.title + ' results', true);
    const actions = `<div class="panel-actions">
      ${button(record.draft ? 'Resume ' + quiz.title : 'Try ' + quiz.title + ' again', 'primary', 'data-formative-start')}
      ${!record.draft && Object.keys(record.missed).length ? button('Retry incorrect questions', 'secondary', 'data-formative-mistakes') : ''}
      ${backLink()}</div>`;
    root.innerHTML = resultsMarkup(summary, null, actions + '<div class="stack" data-formative-solutions></div>');
    const solutions = root.querySelector('[data-formative-solutions]');
    for (const result of summary.results) {
      const index = quiz.questions.findIndex(question => question.id === result.id);
      appendSolution(solutions, quiz.questions[index], result, index, true);
    }
    bind();
    markTerms(solutions);
  }

  function bind() {
    root.querySelector('[data-formative-start]').onclick = () => start();
    const retry = root.querySelector('[data-formative-mistakes]');
    if (retry) retry.onclick = () => start(true);
  }

  show(title, false);
  root.innerHTML = `<div class="stack"><p class="intro">${quiz.questions.length} questions · One mark each · Untimed</p>
    <p>Submit each answer to see the explanation before moving on. For multiple selection, choose every correct option.</p>
    <div class="panel-actions">${button((record.draft ? 'Resume ' : 'Start ') + quiz.title, 'primary', 'data-formative-start')}
    ${record.latest ? button('Review last attempt', 'secondary', 'data-formative-review') : ''}
    ${!record.draft && Object.keys(record.missed).length ? button('Retry incorrect questions', 'secondary', 'data-formative-mistakes') : ''}
    ${backLink()}</div></div>`;
  bind();
  const review = root.querySelector('[data-formative-review]');
  if (review) review.onclick = () => results(formativeSummary(quiz, record.latest));
}

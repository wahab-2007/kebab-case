import { gradeAssessment } from './assessment.js';

const answerIds = 'abcdefgh';
const marks = (value, max) => Number.isInteger(value) ? Math.min(max, Math.max(0, value)) : 0;

function values(question, answer, encode) {
  const length = (question.pairs ?? question.options).length;
  const ids = answerIds.slice(0, length);
  const convert = value => {
    if (encode) return Number.isInteger(value) ? ids[value] ?? null : null;
    if (typeof value !== 'string' || value.length !== 1) return null;
    const index = ids.indexOf(value);
    return index < 0 ? null : index;
  };
  if (question.type === 'single') return convert(answer);
  if (!Array.isArray(answer)) return null;
  const converted = answer.slice(0, question.options.length).map(convert);
  return question.type === 'match' ? converted.map(value => value ?? undefined) : converted.filter(value => value !== null);
}

export const encodeFormativeAnswer = (question, answer) => values(question, answer, true);
export const decodeFormativeAnswer = (question, answer) => values(question, answer, false);

function checkedAnswers(quiz, input) {
  return Object.fromEntries(quiz.questions.flatMap(question => {
    const answer = encodeFormativeAnswer(question, decodeFormativeAnswer(question, input?.[question.id]));
    return answer === null ? [] : [[question.id, answer]];
  }));
}

function readAttempt(quiz, input) {
  if (!input || !Array.isArray(input.ids)) return null;
  const ids = quiz.questions.filter(question => input.ids.includes(question.id)).map(question => question.id);
  if (!ids.length) return null;
  return {
    ids, position: marks(input.position, ids.length - 1), retry: input.retry === true,
    selection: checkedAnswers(quiz, input.selection), submitted: checkedAnswers(quiz, input.submitted),
  };
}

export function readFormativeProgress(quiz, input) {
  return {
    best: Number.isInteger(input?.best) ? marks(input.best, quiz.questions.length) : null,
    missed: checkedAnswers(quiz, input?.missed),
    draft: readAttempt(quiz, input?.draft),
    latest: readAttempt(quiz, input?.latest),
  };
}

export function createFormativeAttempt(quiz, retryIds = []) {
  const ids = quiz.questions.filter(question => !retryIds.length || retryIds.includes(question.id)).map(question => question.id);
  return { ids, position: 0, retry: retryIds.length > 0, selection: {}, submitted: {} };
}

export function formativeSummary(quiz, attempt) {
  const questions = attempt.ids.map(id => quiz.questions.find(question => question.id === id));
  return gradeAssessment(questions, questions.map(question => decodeFormativeAnswer(question, attempt.submitted[question.id])));
}

export function finishFormativeAttempt(quiz, progress, attempt) {
  const summary = formativeSummary(quiz, attempt);
  if (!attempt.retry) {
    progress.best = Math.max(progress.best ?? 0, summary.score);
    progress.missed = {};
  }
  for (const result of summary.results) {
    if (result.correct) delete progress.missed[result.id];
    else progress.missed[result.id] = attempt.submitted[result.id];
  }
  progress.latest = attempt;
  progress.draft = null;
  return summary;
}

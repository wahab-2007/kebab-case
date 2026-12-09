import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readCurriculum } from '../../scripts/read-curriculum.mjs';
import { assessmentDraft, gradeAssessment } from '../../src/ioop2/assessment.js';
import { quizB } from '../../src/ioop2/curriculum/formative/b.js';

test('Quiz B registers all four supplied questions and their complete choices', async () => {
  const { formativeQuizzes, exerciseIndex } = await readCurriculum();
  assert.equal(formativeQuizzes.find(quiz => quiz.id === 'b'), quizB);
  assert.equal(quizB.week, 3);
  assert.deepEqual(quizB.questions.map(question => question.type), ['single', 'multi', 'multi', 'multi']);
  assert.deepEqual(quizB.questions.map(question => question.options.length), [4, 6, 4, 4]);
  for (const question of quizB.questions) {
    assert.equal(exerciseIndex.get(question.id).exercise, question);
    assert.equal(exerciseIndex.get(question.id).lesson.week, 3);
    assert.ok(question.explanation.trim());
    assert.equal(question.feedback.length, question.options.length);
    assert.ok(question.feedback.every(reason => reason.trim()));
  }
});

test('Quiz B uses the published key and awards one mark only for a complete correct selection', () => {
  const questions = quizB.questions;
  const key = [0, [0, 1, 2], [0, 1], [0, 2]];
  assert.deepEqual(questions.map(question => question.answer), key);
  assert.deepEqual(assessmentDraft('formative-b', questions).questions, questions.map(question => question.id));
  assert.equal(gradeAssessment(questions, key).score, 4);
  const partial = gradeAssessment(questions, [0, [0, 1], [0, 1, 2], [2, 0]]);
  assert.equal(partial.score, 2);
  assert.deepEqual(partial.results.map(result => result.correct), [true, false, false, true]);
  assert.equal(gradeAssessment(questions, [1, null, [], [0]]).score, 0);
});

test('all 32 questions match the supplied answer keys and choice counts', async () => {
  const { formativeQuizzes } = await readCurriculum();
  const keys = [
    [[2,3], [0,1,2], [1,2,3,4], [0,1,2,3]],
    [0, [0,1,2], [0,1], [0,2]],
    [[1,2], 0, [0,4], [0,1,2,3]],
    [[2,3], [0,2], 2, [0,1,4]],
    [1, [0,1,2], 2, [0,1]],
    [[1,3,4], [0,1,2,3,4], 0, [1,2,0]],
    [[0,2], [3], 1, [0,1,2,3]],
    [3, 2, [0,1,3], 3],
  ];
  const choices = [[4,4,5,4], [4,6,4,4], [5,5,5,4], [4,4,5,6], [4,3,4,4], [5,5,3,3], [5,4,5,4], [4,4,5,4]];
  assert.equal(formativeQuizzes.map(quiz => quiz.id).join(''), 'abcdefgh');
  assert.deepEqual(formativeQuizzes.map(quiz => quiz.questions.map(question => question.options.length)), choices);
  assert.deepEqual(formativeQuizzes.map(quiz => quiz.questions.map(question => question.answer)), keys);
  for (const [index, quiz] of formativeQuizzes.entries()) {
    assert.equal(gradeAssessment(quiz.questions, keys[index]).score, 4);
    assert.equal(gradeAssessment(quiz.questions, [null, null, null, null]).score, 0);
  }
});

test('formative storage preserves answers by ID and keeps a full-quiz best during retries', async () => {
  const { formativeQuizzes } = await readCurriculum();
  const { createFormativeAttempt, encodeFormativeAnswer, decodeFormativeAnswer, finishFormativeAttempt,
    readFormativeProgress } = await import('../../src/ioop2/formative-progress.js');
  const { exportSave, freshSave, importSave } = await import('../../src/ioop2/systems/save.js');
  const quiz = formativeQuizzes.find(item => item.id === 'f');
  const save = freshSave();
  const attempt = createFormativeAttempt(quiz);
  const progress = readFormativeProgress(quiz);
  const mvc = quiz.questions[3];
  for (const question of quiz.questions) attempt.submitted[question.id] = encodeFormativeAnswer(question, question.answer);
  attempt.submitted[mvc.id] = encodeFormativeAnswer(mvc, [0,1,2]);
  assert.deepEqual(attempt.submitted[mvc.id], ['a', 'b', 'c']);
  assert.equal(finishFormativeAttempt(quiz, progress, attempt).score, 3);
  save.formative.f = progress;
  const restored = readFormativeProgress(quiz, importSave(exportSave(save)).formative.f);
  assert.deepEqual(restored, progress);
  assert.deepEqual(decodeFormativeAnswer(mvc, restored.missed[mvc.id]), [0,1,2]);
  const retry = createFormativeAttempt(quiz, Object.keys(restored.missed));
  assert.deepEqual(retry.ids, [mvc.id]);
  retry.submitted[mvc.id] = encodeFormativeAnswer(mvc, mvc.answer);
  assert.equal(finishFormativeAttempt(quiz, restored, retry).score, 1);
  assert.equal(restored.best, 3);
  assert.deepEqual(restored.missed, {});
});

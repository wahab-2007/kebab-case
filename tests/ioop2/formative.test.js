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

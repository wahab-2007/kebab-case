import assert from 'node:assert/strict';
import { formativeQuizzes } from '../../src/ioop2/curriculum/formative/index.js';

export async function runFormativeBrowserChecks(browser, url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const check = (role, name) => page.getByRole(role, { name, exact: true }).check();
  const submit = () => click('Submit answer');
  const next = () => click('Next question');

  try {
    await page.goto(url + '#ioop2/exam');
    await page.getByRole('link', { name: 'Formative quizzes', exact: true }).click();
    await page.getByRole('link', { name: 'Start Quiz B', exact: true }).click();
    await click('Start Quiz B');

    await check('radio', 'A. public class Car extends Vehicle');
    assert.equal(await page.locator('.formative-review').count(), 0);
    await submit();
    assert.equal(await page.getByRole('button', { name: 'Submit answer', exact: true }).count(), 0);
    await page.getByRole('heading', { name: 'Question 1 · Correct', exact: true }).waitFor();
    await next();
    await check('checkbox', 'A. Kitchen inherits from room.');
    await check('checkbox', 'B. Daffodil inherits from plant.');
    await submit();
    await next();
    await check('checkbox', 'A. super');
    await check('checkbox', 'B. protected');
    await submit();
    await click('Previous question');
    await page.getByRole('heading', { name: 'Question 2 · Incorrect', exact: true }).waitFor();
    await next();
    await next();

    await check('checkbox', 'A. private');
    await page.reload();
    await click('Resume Quiz B');
    await page.getByRole('heading', { level: 3, name: /attempt to override/ }).waitFor();
    assert.ok(await page.getByRole('checkbox', { name: 'A. private', exact: true }).isChecked());
    assert.equal(await page.locator('[data-formative-question] .q-code').count(), 2);
    assert.equal(await page.locator('.formative-review').count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    await check('checkbox', 'C. int speed');
    await submit();
    await page.getByText('Technical clarification', { exact: true }).waitFor();
    await click('See results');
    await page.getByRole('heading', { name: 'Quiz B results', exact: true }).waitFor();
    await page.getByText('3 / 4', { exact: true }).waitFor();
    const reviewed = page.locator('.formative-review').last();
    await reviewed.getByRole('heading', { name: 'How the override works', exact: true }).waitFor();
    assert.ok((await reviewed.locator('pre.q-code').last().textContent()).includes('walk\ncycle'));
    assert.equal(await page.locator('.formative-review').count(), 4);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    await page.reload();
    await click('Review last attempt');
    await click('Retry incorrect questions');
    await page.getByText('Question 1 of 1 · 0 submitted', { exact: true }).waitFor();
    await check('checkbox', 'A. Kitchen inherits from room.');
    await check('checkbox', 'B. Daffodil inherits from plant.');
    await check('checkbox', 'C. Pen inherits from stationery.');
    await submit();
    await click('See results');
    assert.equal(await page.getByRole('button', { name: 'Retry incorrect questions', exact: true }).count(), 0);
    await page.getByRole('link', { name: 'All formative quizzes', exact: true }).first().click();
    await page.getByText('Completed · Best score 3 / 4', { exact: true }).waitFor();

    await page.getByRole('link', { name: 'Start Quiz A', exact: true }).click();
    await click('Start Quiz A');
    for (const options of [
      ['C. It holds the actual value of a number.', 'D. You can use operators on it.'],
      ['A. Strings can be manipulated with the + operator.', 'B. Strings store their text as an array of characters.', 'C. Strings are built into Java at a fundamental level.'],
      ['B. paintColour', 'C. currentRoad', 'D. engine', 'E. insuranceStatus'],
    ]) {
      for (const name of options) await check('checkbox', name);
      await submit();
      await next();
    }
    for (const row of [4, 3, 2]) await click('Move line ' + row + ' up');
    await submit();
    await click('See results');
    await page.getByText('4 / 4', { exact: true }).waitFor();
    for (const quiz of formativeQuizzes.slice(2)) {
      await page.goto(url + '#ioop2/formative/' + quiz.id);
      await click('Start ' + quiz.title);
      for (const [index, question] of quiz.questions.entries()) {
        const field = page.locator('[data-formative-question]');
        await field.locator('[data-exercise-id="' + question.id + '"]').waitFor();
        assert.equal(await page.locator('.formative-review').count(), 0);
        if (question.type === 'match') {
          const selectors = field.getByRole('combobox');
          assert.equal(await selectors.count(), question.options.length);
          for (const [row, value] of question.answer.entries()) await selectors.nth(row).selectOption(String(value));
        } else if (question.type === 'order') {
          for (let row = question.options.length; row >= 2; row--) await click('Move line ' + row + ' up');
        } else {
          const inputs = field.getByRole(question.type === 'single' ? 'radio' : 'checkbox');
          assert.equal(await inputs.count(), question.options.length);
          for (const value of [].concat(question.answer)) await inputs.nth(value).check();
        }
        await submit();
        await page.getByRole('heading', { name: 'Question ' + (index + 1) + ' · Correct', exact: true }).waitFor();
        if (index < quiz.questions.length - 1) await next();
      }
      await click('See results');
      await page.getByText('4 / 4', { exact: true }).waitFor();
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

import assert from 'node:assert/strict';

export async function runFormativeBrowserChecks(browser, url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const check = (role, name) => page.getByRole(role, { name, exact: true }).check();

  try {
    await page.goto(url + '#ioop2/exam');
    await page.getByRole('link', { name: 'Formative quizzes', exact: true }).click();
    await page.getByRole('link', { name: 'Open Quiz B', exact: true }).click();
    await click('Start Quiz B');

    await check('radio', 'A. public class Car extends Vehicle');
    await click('Next question');
    await check('checkbox', 'A. Kitchen inherits from room.');
    await check('checkbox', 'B. Daffodil inherits from plant.');
    await click('Next question');
    await check('checkbox', 'A. super');
    await check('checkbox', 'B. protected');
    await click('Flag question');
    await page.getByRole('button', { name: 'Question 3, flagged, answered', exact: true }).waitFor();
    await click('Next question');

    await check('checkbox', 'A. private');
    await page.reload();
    await click('Resume Quiz B');
    await page.getByRole('heading', { level: 3, name: /attempt to override/ }).waitFor();
    assert.ok(await page.getByRole('checkbox', { name: 'A. private', exact: true }).isChecked());
    assert.equal(await page.locator('[data-assessment-question] .q-code').count(), 2);
    assert.equal(await page.locator('.formative-review').count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    await click('Submit assessment');
    await click('Keep studying');
    await check('checkbox', 'C. int speed');
    await click('Submit assessment');
    await click('Submit and mark');

    await page.getByRole('heading', { name: 'Quiz B results', exact: true }).waitFor();
    await page.getByText('3 / 4', { exact: true }).waitFor();
    await page.getByRole('heading', { name: 'Question 2 · Incorrect', exact: true }).waitFor();
    const reviewed = page.locator('.formative-review').last();
    await reviewed.getByRole('heading', { name: 'How the override works', exact: true }).waitFor();
    await reviewed.getByRole('heading', { name: 'Worked example', exact: true }).waitFor();
    assert.ok((await reviewed.locator('pre.q-code').last().textContent()).includes('walk\ncycle'));
    assert.equal(await page.locator('.formative-review').count(), 4);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    await click('Try Quiz B again');
    await page.getByText('0 of 4 answered', { exact: true }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

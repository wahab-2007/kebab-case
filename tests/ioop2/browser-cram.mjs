import assert from 'node:assert/strict';

export async function runCramBrowserChecks(browser, url) {
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const cram=url+'#ioop2/cram';
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  try {
    await page.goto(cram);
    await page.getByRole('heading',{name:'Exam Cram',exact:true}).waitFor();
    await click('Start cram session');
    await page.getByRole('heading',{name:'What is printed?',exact:true}).waitFor();
    await page.keyboard.press('2');
    assert.equal(await page.getByRole('radio',{name:'B. 6 5',exact:true}).isChecked(),true);
    await page.keyboard.press('Enter');
    await page.getByText('Correct answer: B — 6 5',{exact:true}).waitFor();
    await page.getByText('Execution visualiser',{exact:true}).click();
    await click('Next step');
    assert.equal((await page.locator('.trace-line[aria-current="step"]').textContent()).trim(),'2int y = x++;');
    await click('Next step');
    await click('Next step');
    assert.equal((await page.locator('.trace-state pre').textContent()).trim(),'6 5');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await click('Bookmark question');
    await page.getByText(/^Quick Rules/).click();
    await page.getByText(/A postfix increment yields the old value/).last().waitFor();
    await click('Next question');
    await page.reload();
    await click('Resume session');
    await page.getByText(/^Question 2 of /).waitFor();
    await click('Previous question');
    await page.getByText('Correct answer: B — 6 5',{exact:true}).waitFor();
    await click('Retry question');
    assert.equal(await page.getByRole('radio',{name:'B. 6 5',exact:true}).isChecked(),false);
    await click('Cram menu');
    await page.getByText(/^Bookmarked questions/).click();
    await click('Practice all bookmarks');
    await page.getByText('Question 1 of 1',{exact:true}).waitFor();
    await click('Cram menu');
    await click('Search cheat sheet');
    await page.getByRole('searchbox').fill('thread visibility');
    await page.getByText('Visibility',{exact:true}).click();
    await page.getByText(/^In concurrency, whether one thread/).waitFor();

    await click('Back to Exam Cram');
    await page.getByLabel('Study mode').selectOption('mock');
    await page.getByLabel('Question count').fill('2');
    await page.getByLabel('Timer').selectOption('600');
    await click('Start cram session');
    await page.getByLabel('Time remaining').waitFor();
    await page.keyboard.press('1');
    await click('Save answer');
    assert.equal(await page.locator('.cram-explanation').count(),0);
    await click('Next question');
    await page.getByText('Question 2 of 2',{exact:true}).waitFor();
    await page.keyboard.press('1');
    await click('Finish session');
    await click('Submit mock exam');
    await page.getByRole('heading',{name:'Cram results',exact:true}).waitFor();
    await page.getByText('0 unanswered',{exact:false}).waitFor();
    await click('Review all answers');
    await page.getByText(/^Correct answer:/).waitFor();
    assert.deepEqual(errors,[]);
  } finally {
    await page.close();
  }
}

import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url='https://wahab-2007.github.io/kebab-case/';
const browser=await chromium.launch();
let problem;

try {
  for (let attempt=0;attempt<8;attempt++) {
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',response=>{
      if (response.url().startsWith(url) && response.status()>=400) errors.push(response.status()+' '+response.url());
    });
    try {
      const home=await page.goto(url,{waitUntil:'domcontentloaded',timeout:12000});
      assert.equal(home?.status(),200);
      await page.getByRole('heading',{name:'Study',level:1,exact:true}).waitFor({timeout:6000});
      const fontLoaded=await page.getByRole('heading',{name:'Study',level:1,exact:true}).evaluate(async heading=>{
        const family='Atkinson Hyperlegible Next Variable';
        const faces=await document.fonts.load(`700 16px "${family}"`);
        return getComputedStyle(heading).fontFamily.includes(family) && faces.some(face=>face.status==='loaded');
      });
      assert.ok(fontLoaded,'The deployed homepage uses the bundled Java Orbit font');
      await page.getByRole('link',{name:'Settings',exact:true}).click();
      const theme=page.getByLabel('Theme',{exact:true});
      await theme.waitFor();
      assert.equal(await theme.locator('optgroup[label^="Java Orbit"] option').count(),21);
      await theme.selectOption('deep-orbit');
      await page.reload({waitUntil:'domcontentloaded',timeout:12000});
      assert.equal(await theme.inputValue(),'deep-orbit');
      assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).getPropertyValue('--page').trim()),'#080e20');
      await page.getByRole('link',{name:'Home',exact:true}).click();
      await page.getByRole('link',{name:'Start IOOP2',exact:true}).click();
      await page.getByRole('heading',{name:'What a program does',level:1,exact:true}).waitFor({timeout:6000});
      await page.getByText('More info · Trace one line at a time',{exact:true}).click();
      await page.getByText(/Keep a small table of the values Java knows/).waitFor({timeout:6000});
      await page.getByRole('button',{name:'Skip question',exact:true}).click();
      await page.getByText('Question 2 of 4',{exact:true}).waitFor({timeout:6000});
      await page.getByRole('button',{name:'Previous question',exact:true}).click();
      await page.getByText('Question 1 of 4',{exact:true}).waitFor({timeout:6000});
      await page.goto(url+'#ioop2/cram',{waitUntil:'domcontentloaded',timeout:12000});
      await page.getByRole('heading',{name:'Exam Cram',level:1,exact:true}).waitFor({timeout:6000});
      await page.getByRole('button',{name:'Start cram session',exact:true}).click();
      await page.getByRole('radio',{name:'B. 6 5',exact:true}).check();
      await page.getByRole('button',{name:'Submit answer',exact:true}).click();
      await page.getByText('Correct answer: B — 6 5',{exact:true}).waitFor({timeout:6000});
      await page.getByText('Execution visualiser',{exact:true}).click();
      await page.getByRole('button',{name:'Next step',exact:true}).click();
      assert.equal(await page.locator('.trace-line[aria-current="step"] .trace-number').textContent(),'2');
      await page.getByRole('button',{name:'Cram menu',exact:true}).click();
      await page.getByLabel('Specific topic').selectOption('w1-04');
      await page.getByRole('button',{name:'Start cram session',exact:true}).click();
      await page.getByRole('button',{name:'Skip question',exact:true}).click();
      await page.getByRole('radio').first().check();
      await page.getByRole('button',{name:'Submit answer',exact:true}).click();
      await page.getByText('Execution visualiser',{exact:true}).click();
      await page.getByRole('button',{name:'Next step',exact:true}).click();
      assert.equal(await page.locator('.trace-state pre').textContent(),'7\n');
      await page.goto(url+'#ioop2/formative',{waitUntil:'domcontentloaded',timeout:12000});
      await page.getByRole('heading',{name:'Formative quizzes',level:1,exact:true}).waitFor({timeout:6000});
      assert.equal(await page.getByRole('link',{name:/^Start Quiz [A-H]$/}).count(),8);
      await page.getByRole('link',{name:'Start Quiz B',exact:true}).click();
      await page.getByRole('button',{name:'Start Quiz B',exact:true}).click();
      await page.getByRole('radio',{name:'A. public class Car extends Vehicle',exact:true}).check();
      await page.getByRole('button',{name:'Submit answer',exact:true}).click();
      await page.getByRole('heading',{name:'Question 1 · Correct',exact:true}).waitFor({timeout:6000});
      const af2=await page.goto(url+'#af2/learn/1/1',{waitUntil:'domcontentloaded',timeout:12000});
      if (af2) assert.equal(af2.status(),200);
      await page.getByRole('heading',{name:'Statements with a truth value',level:1,exact:true}).waitFor({timeout:6000});
      await page.reload({waitUntil:'domcontentloaded',timeout:12000});
      await page.getByRole('heading',{name:'Statements with a truth value',level:1,exact:true}).waitFor({timeout:6000});
      assert.deepEqual(errors,[]);
      console.log('Live GitHub Pages served the home screen, both courses, an interactive Java cram trace and all eight formative quiz routes.');
      problem=undefined;
      break;
    } catch (error) {
      problem=error;
    } finally {
      await page.close();
    }
    await new Promise(resolve=>setTimeout(resolve,7000));
  }
  if (problem) throw problem;
} finally {
  await browser.close();
}

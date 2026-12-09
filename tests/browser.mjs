import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, extname, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { runFormativeBrowserChecks } from './ioop2/browser-formative.mjs';
import { runCramBrowserChecks } from './ioop2/browser-cram.mjs';
import { runExerciseBrowserChecks } from './ioop2/browser-exercises.mjs';
import { themeGroups } from '../src/shared/theme-presets.js';

const base='/kebab-case/';
const directory=resolve('dist');
const pictures=resolve('test-results');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=resolve(directory,path.slice(base.length)||'index.html');
  if (!path.startsWith(base)||!file.startsWith(directory+sep)) { res.writeHead(404).end(); return; }
  try {
    const bytes=await readFile(file);
    res.writeHead(200,{'content-type':types[extname(file)]??'application/octet-stream'}).end(bytes);
  } catch { res.writeHead(404).end(); }
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const url='http://127.0.0.1:'+server.address().port+base;
await mkdir(pictures,{recursive:true});
const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ??
  (!process.env.KEBAB_BUNDLED_CHROMIUM&&existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
let browser;

const heading=(page,name,level=1)=>page.getByRole('heading',{level,name,exact:true}).waitFor();
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const click=(page,name)=>button(page,name).click();
const open=async(page,route,title)=>{
  await page.goto(url+(route?'#'+route:''));
  await heading(page,title);
  await page.locator('#study-content:not([aria-busy])').waitFor();
};
const screenshot=(page,name)=>page.screenshot({path:join(pictures,name+'.png'),fullPage:true,animations:'disabled'});
const horizontal=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
const sourceCount=page=>page.evaluate(()=>window.cues);

try {
  browser=await chromium.launch({executablePath});
  const page=await browser.newPage({viewport:{width:1440,height:950},acceptDownloads:true});
  page.setDefaultTimeout(8000);
  await page.addInitScript(()=>{
    const start=AudioBufferSourceNode.prototype.start;
    window.cues=0;
    AudioBufferSourceNode.prototype.start=function(...args) {
      window.cues++;
      return start.apply(this,args);
    };
  });
  const requests=[];
  const failures=[];
  function watch(tab) {
    tab.on('pageerror',error=>failures.push(error.message));
    tab.on('response',response=>{ if (response.status()>=400) failures.push(response.status()+' '+response.url()); });
  }
  watch(page);
  page.on('request',request=>requests.push(new URL(request.url()).pathname));

  await open(page,'','Study');
  const initial=[...new Set(requests)];
  assert.ok(initial.every(path=>!/(katex|rush|syntax|walkthrough|\.ogg|\.wav)/i.test(path)));
  assert.equal(await sourceCount(page),0);
  const compressed=initial.filter(path=>/\.(js|css)$/.test(path)).reduce((size,path)=>
    size+gzipSync(readFileSync(join(directory,path.slice(base.length)))).length,0);
  const timing=await page.evaluate(()=>performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd);
  console.log(`Cold home: ${initial.length} asset requests, ${(compressed/1024).toFixed(1)} KiB gzipped JS/CSS, DOMContentLoaded ${Math.round(timing)} ms.`);
  await screenshot(page,'kebab-home');

  await page.getByRole('link',{name:'Start IOOP2',exact:true}).click();
  await heading(page,'What a program does');
  await page.waitForFunction(()=>window.cues>0);
  const term=page.locator('.glossary-term').first();
  await term.focus();
  await page.getByRole('tooltip').waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('tooltip').waitFor({state:'hidden'});
  await screenshot(page,'kebab-java-lesson');
  const javaExercise=page.locator('.q-exercise');
  await javaExercise.locator('input[type=radio]').nth(0).check();
  await click(page,'Check answer');
  await javaExercise.getByText('Try another answer',{exact:true}).waitFor();
  await javaExercise.locator('input[type=radio]').nth(1).check();
  await click(page,'Check answer');
  await page.getByRole('button',{name:/Continue/}).click();
  await page.getByLabel('Exact program output').fill('Ready to learn');
  await click(page,'Skip question');
  await page.getByText('Question 3 of 4',{exact:true}).waitFor();
  await click(page,'Previous question');
  assert.equal(await page.getByLabel('Exact program output').inputValue(),'Ready to learn');
  await click(page,'Previous question');
  assert.ok(await javaExercise.locator('input[type=radio]').nth(1).isChecked());
  await page.getByRole('button',{name:/Continue/}).click();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'AF2',exact:true}).click();
  await heading(page,'AF2 study route');
  await page.getByRole('link',{name:'Start learning',exact:true}).click();
  await heading(page,'Statements with a truth value');
  await page.getByLabel('Close the door',{exact:true}).check();
  await click(page,'Check answer');
  await page.getByText('Try another answer.',{exact:true}).waitFor();
  await click(page,'Skip question');
  await click(page,'Previous question');
  assert.ok(await page.getByLabel('Close the door',{exact:true}).isChecked());
  await click(page,'Skip question');
  await click(page,'Skip question');
  await click(page,'Skip question');
  await heading(page,'Review unanswered questions',2);
  await click(page,'Review questions');
  assert.ok(await page.getByLabel('Close the door',{exact:true}).isChecked());
  await open(page,'ioop2/lesson/w0-01','What a program does');
  assert.equal(await page.getByLabel('Exact program output').inputValue(),'Ready to learn');
  await click(page,'Check answer');
  await page.getByRole('button',{name:/Continue/}).click();
  await javaExercise.getByLabel('False',{exact:true}).check();
  await click(page,'Check answer');
  await page.getByRole('button',{name:/Continue/}).click();
  await page.getByLabel('Blank 1',{exact:true}).fill('Launch');
  await click(page,'Check answer');
  await page.getByRole('button',{name:/^Finish/}).click();
  await heading(page,'Lesson complete');
  assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('kebab-case.v1')).ioop2.lessons['w0-01'].mastered===false));

  await open(page,'ioop2/lab','Java Lab');
  await click(page,'Next step');
  await page.getByText('sum = 1',{exact:true}).waitFor();
  await click(page,'Compiler help');
  await page.getByLabel('Edit Java code').fill('static int sizeOf(String text) {\n    return text.length();\n}');
  await click(page,'Check answer');
  await page.getByText('Correct',{exact:true}).waitFor();
  await click(page,'Reset code');
  assert.ok((await page.getByLabel('Edit Java code').inputValue()).includes('text.length;'));

  await open(page,'ioop2/boss/boss-1','Week 1 assessment');
  await click(page,'Exam conditions');
  await click(page,'Flag question');
  await click(page,'Next question');
  await page.reload();
  await click(page,'Resume assessment');
  await page.getByRole('button',{name:'Question 1, flagged'}).waitFor();
  await click(page,'Submit assessment');
  await click(page,'Submit and mark');
  await heading(page,'Assessment results');

  await open(page,'revision/mistakes','Mistake notebook');
  const javaMistake=page.locator('details').filter({hasText:/IOOP2 · Which part is the output/});
  await javaMistake.locator('summary').click();
  await javaMistake.getByText('Correct answer',{exact:true}).waitFor();
  await open(page,'revision','Revision');
  await page.getByLabel('Review filter').selectOption('wrong');
  await click(page,'Start revision');
  await heading(page,'Revision round');
  const first=await page.locator('[data-review-status] small').textContent();
  if (first.startsWith('AF2')) {
    await page.getByLabel('9 is prime',{exact:true}).check();
    await click(page,'Check answer');
  } else {
    await javaExercise.locator('input[type=radio]').nth(1).check();
    await click(page,'Check answer');
  }
  await click(page,'Next question');
  const second=await page.locator('[data-review-status] small').textContent();
  assert.notEqual(first.split(' · ')[0],second.split(' · ')[0]);

  await open(page,'arcade','Arcade');
  assert.equal(await page.locator('.arcade-card').count(),15);
  await page.getByRole('navigation',{name:'Arcade filters'}).getByRole('link',{name:'IOOP2',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.arcade-card').length===5);
  await screenshot(page,'kebab-arcade');
  await open(page,'arcade/ioop2/syntax','Syntax Sprint');
  await click(page,'Start 60-second round');
  await javaExercise.getByLabel('True',{exact:true}).check();
  await click(page,'Check answer');
  await click(page,'Next challenge');
  await click(page,'End round');
  await click(page,'Play again');
  await javaExercise.locator('input[type=radio]').first().waitFor();
  await open(page,'arcade/ioop2/debug','Debug Dungeon');
  await click(page,'Start untimed');
  await javaExercise.locator('input[type=radio]').first().check();
  await click(page,'Check answer');
  await javaExercise.getByText('Correct',{exact:true}).waitFor();
  await open(page,'arcade/ioop2/builder','Code Builder');
  await click(page,'Start untimed');
  assert.equal(await page.locator('.q-reorder li').count(),4);
  await click(page,'Check answer');
  await page.getByRole('button',{name:'Next challenge',exact:true}).waitFor();
  await open(page,'arcade/ioop2/objects','Object Factory');
  await click(page,'a = new Counter()');
  await click(page,'b = a');
  await click(page,'Check mission');
  await page.getByText('Change the shared object',{exact:true}).waitFor();
  await click(page,'b.increment()');
  await click(page,'b.increment()');
  await click(page,'Check mission');
  await page.getByText('Separate the references',{exact:true}).waitFor();
  await click(page,'b = new Counter()');
  await click(page,'b.increment()');
  await click(page,'Check mission');
  await heading(page,'Factory complete',2);
  await open(page,'arcade/ioop2/threads','Thread Traffic');
  for (const worker of ['A','B','A','B','A','B']) await click(page,'Advance '+worker);
  await click(page,'Next schedule');
  await click(page,'Advance A');
  assert.ok(await button(page,'Advance B').isDisabled());
  for (const worker of ['A','A','B','B','B']) await click(page,'Advance '+worker);
  await heading(page,'Thread Traffic complete',2);

  await open(page,'settings','Settings');
  assert.equal(await page.getByRole('combobox',{name:/sound/i}).count(),0);
  const volume=page.getByRole('slider',{name:'Interface volume',exact:true});
  await volume.fill('0.27');
  const theme=page.getByLabel('Theme',{exact:true});
  for (const [group,presets] of themeGroups) {
    if (!group.startsWith('Java Orbit')) continue;
    for (const [id] of presets) {
      await theme.selectOption(id);
      assert.equal(await page.locator('html').getAttribute('data-theme'),id);
      assert.equal(await page.locator('html').getAttribute('data-orbit-theme'),'');
    }
  }
  await theme.selectOption('deep-orbit');
  await page.reload();
  assert.equal(await theme.inputValue(),'deep-orbit');
  assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).getPropertyValue('--page').trim()),'#080e20');
  await theme.selectOption('cosy');
  assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).getPropertyValue('--page').trim()),'#f4efe9');
  await theme.selectOption('midnight');
  await page.reload();
  assert.equal(await page.getByLabel('Theme',{exact:true}).inputValue(),'midnight');
  assert.equal(await volume.inputValue(),'0.27');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'dark');
  await page.getByLabel('Mute all sounds').check();
  const before=await sourceCount(page);
  await page.getByRole('link',{name:'Home',exact:true}).click();
  await heading(page,'Study');
  assert.equal(await sourceCount(page),before);
  await screenshot(page,'kebab-midnight');
  assert.ok(requests.every(path=>!/\.(ogg|wav|mp3|flac)$/.test(path)));

  const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  watch(mobile);
  await open(mobile,'','Study');
  assert.ok(await horizontal(mobile));
  await screenshot(mobile,'kebab-mobile');
  await open(mobile,'ioop2/lesson/w0-01','What a program does');
  assert.ok(await horizontal(mobile));
  await open(mobile,'settings','Settings');
  await mobile.getByLabel('Text size',{exact:true}).selectOption('larger');
  assert.ok(await horizontal(mobile));
  await screenshot(mobile,'kebab-mobile-settings');
  await runExerciseBrowserChecks(browser,url);
  await runCramBrowserChecks(browser,url);
  await runFormativeBrowserChecks(browser,url);
  assert.deepEqual(failures,[]);
  console.log('PASS Both courses, answers, resumable Java exams, mixed revision, five Java games, fixed audio, themes, mobile, Exam Cram, Formative Quiz B and Java exercise fixtures.');
} finally {
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}

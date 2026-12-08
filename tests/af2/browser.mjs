import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { evaluate, parse, truthTable } from '../../src/af2/math/logic.js';
import { fraction } from '../../src/af2/math/discrete.js';

const dist=resolve('dist');
const base='/kebab-case/';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.ogg':'audio/ogg','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf'};
const server=createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(!pathname.startsWith(base)){res.writeHead(404).end();return;}
  const file=resolve(dist,pathname.slice(base.length)||'index.html');
  if(!file.startsWith(dist+sep) || !existsSync(file)){res.writeHead(404).end();return;}
  res.writeHead(200,{'content-type':types[extname(file)]??'application/octet-stream'});
  res.end(readFileSync(file));
});
await new Promise((resolve,reject)=>{
  server.once('error',reject);
  server.listen(0,'127.0.0.1',resolve);
});
const url='http://127.0.0.1:'+server.address().port+base;
const pictures=resolve('test-results');
await mkdir(pictures,{recursive:true});
let browser;
let lastAction='Launch Chromium';
try {
  const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
    (!process.env.KEBAB_BUNDLED_CHROMIUM&&existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
  browser=await chromium.launch({ executablePath, channel:executablePath?undefined:'chromium' });
  const page=await browser.newPage({ viewport:{width:1440,height:960},acceptDownloads:true });
  page.setDefaultTimeout(7500);
  await page.addInitScript(()=>{
    const start=AudioBufferSourceNode.prototype.start;
    window.startedAudioCues=0;
    AudioBufferSourceNode.prototype.start=function(...args){
      window.startedAudioCues++;
      window.latestAudioBuffer=this.buffer;
      return start.apply(this,args);
    };
  });
  const failures=[];
  const requests=[];
  watch(page,failures,requests);
  await page.goto(url+'#af2');
  await heading(page,'AF2 study route');
  const tools=page.getByRole('navigation',{name:'Main navigation'});
  assert.deepEqual(await tools.getByRole('link').allTextContents(),['Home','IOOP2','AF2','Arcade','Revision','Collection','Settings']);
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'light');
  assert.equal(await page.locator('.course-week').count(),10);
  assert.equal(await page.locator('.course-week[open]').count(),1);
  assert.equal(await page.locator('.course-planet').getAttribute('aria-hidden'),'true');
  await page.locator('.checkpoint[aria-current=step]').getByText('Statements with a truth value').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:join(pictures,'af2-desktop.png'),fullPage:true,animations:'disabled'});
  const initial=[...new Set(requests)];
  assert.ok(initial.every(path=>!/\.(ogg|wav)$/.test(path)),'Audio is not fetched before an interaction');
  assert.ok(initial.every(path=>!/(katex|rush|07-)/i.test(path)),'Other modules are deferred until navigation');
  const compressed=initial.filter(path=>/\.(js|css)$/.test(path)).reduce((size,path)=>size+gzipSync(readFileSync(join(dist,path.slice(base.length)))).length,0);
  const nav=await page.evaluate(()=>performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd);
  console.log(`Cold AF2 route: ${initial.length} asset requests, ${(compressed/1024).toFixed(1)} KiB gzipped JS/CSS, Chromium DOMContentLoaded ${Math.round(nav)} ms.`);

  const finalWeek=page.locator('.course-week[data-week="10"]');
  await finalWeek.locator('summary').click();
  await finalWeek.getByRole('link',{name:/Hasse diagrams and extremal elements/}).waitFor();
  await go(page,'learn/10','AF2 study route');
  await finalWeek.getByRole('link',{name:/Hasse diagrams and extremal elements/}).waitFor();
  assert.equal(await page.locator('.course-week[open]').count(),1);
  await tools.getByRole('link',{name:'AF2',exact:true}).click();
  await page.locator('.course-week[data-week="1"][open] .checkpoint[aria-current=step]').waitFor();
  await page.getByRole('link',{name:'Start learning'}).click();
  await heading(page,'Statements with a truth value');
  await page.getByText('Visual demonstration',{exact:true}).click();
  await page.getByRole('button',{name:'P=T',exact:true}).waitFor();
  await page.screenshot({path:join(pictures,'af2-lesson.png'),fullPage:true,animations:'disabled'});
  await page.getByLabel('Close the door',{exact:true}).check();
  await click(page,'Check answer');
  await page.getByText('Try another answer.',{exact:true}).waitFor();
  await click(page,'Get hint');
  await page.getByText('Hint 1',{exact:true}).waitFor();
  await page.reload();
  await page.getByText('Hint 1',{exact:true}).waitFor();
  await page.getByLabel('9 is prime',{exact:true}).check();
  await click(page,'Check answer');
  await click(page,'Next exercise');
  await page.getByLabel('No',{exact:true}).check();
  await click(page,'Check answer');
  await click(page,'Next exercise');
  await page.getByLabel('Yes. It makes a claim that is true or false.',{exact:true}).check();
  await click(page,'Check answer');
  await click(page,'Complete checkpoint');
  await heading(page,'Checkpoint complete',2);
  await go(page,'home','AF2 study route');
  await page.getByText('1 of 100',{exact:true}).waitFor();
  assert.ok(requests.every(path=>!/\.(ogg|wav|mp3)$/.test(path)),'Original effects play from memory');
  await page.waitForFunction(()=>window.startedAudioCues>0,undefined,{timeout:5000}).catch(()=>{
    throw new Error('No Web Audio source started after user interactions in the lesson.');
  });
  await go(page,'practice','Practice');
  await page.getByText(/Which sentence is a proposition/).click();
  await page.getByRole('link',{name:'Retry question'}).click();
  await heading(page,'Practice round');
  await page.getByLabel('9 is prime',{exact:true}).check();
  await click(page,'Check answer');
  await click(page,'Finish round');
  await heading(page,'Round complete',2);
  await go(page,'collection','Sticker collection');
  await page.getByText('AF2 · Earned',{exact:true}).first().waitFor();

  await go(page,'lab','Maths Lab');
  await page.getByText(/Logically equivalent/).waitFor();
  const fileEvent=page.waitForEvent('download');
  await click(page,'LaTeX');
  const file=await fileEvent;
  assert.match(await readFile(await file.path(),'utf8'),/\\begin\{array\}/);
  await page.getByLabel('Compare with (optional)').fill('P ∧ Q');
  await click(page,'Build truth table');
  await page.getByText(/Counterexample/).waitFor();
  await page.getByLabel('Formula',{exact:true}).fill('P + Q');
  await click(page,'Build truth table');
  await page.getByText('Check the formula',{exact:true}).waitFor();
  await go(page,'lab/sets','Maths Lab');
  await page.getByText('A ∩ B',{exact:true}).waitFor();

  await go(page,'arcade','Arcade');
  assert.equal(await page.locator('.arcade-entry').count(),10);
  await page.screenshot({path:join(pictures,'af2-arcade.png'),fullPage:true,animations:'disabled'});
  await go(page,'arcade/logic/survival','Infinite Propositional Logic');
  await click(page,'Start round');
  let truth=await evaluateLogic(page);
  await page.keyboard.press(truth?'t':'f');
  assert.ok(Number(await page.locator('#game-score').textContent())>=10);
  truth=await evaluateLogic(page);
  await click(page,truth?'FALSE':'TRUE');
  await heading(page,'Run complete',2);
  await click(page,'Play again');
  assert.equal(await page.locator('#game-score').textContent(),'0');
  await go(page,'arcade/logic/daily','Infinite Propositional Logic');
  await click(page,'Start round');
  const daily=await page.locator('#logic-formula').textContent();
  await page.reload();
  await click(page,'Start round');
  assert.equal(await page.locator('#logic-formula').textContent(),daily);
  await go(page,'arcade/logic/custom','Infinite Propositional Logic');
  await page.getByLabel('Seconds per question').fill('3');
  await click(page,'Start round');
  await heading(page,'Out of time',2);
  await click(page,'Change mode');
  await click(page,'Zen');
  await click(page,'Start round');
  truth=await evaluateLogic(page);
  await click(page,truth?'FALSE':'TRUE');
  await click(page,'Next formula');
  await page.getByRole('button',{name:'TRUE',exact:true}).waitFor();

  await go(page,'arcade/rush','Logic Rush');
  await click(page,'Start Logic Rush');
  const frameMs=await page.evaluate(()=>new Promise(resolve=>{
    const samples=[];
    let previous;
    function tick(now){
      if(previous!==undefined)samples.push(now-previous);
      previous=now;
      if(samples.length===30)resolve(samples.toSorted((a,b)=>a-b)[15]);
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }));
  console.log(`Logic Rush: ${frameMs.toFixed(1)} ms median frame interval in headless Chromium.`);
  const formula=await page.locator('#rush-formula').textContent();
  const vars=await page.locator('#rush-assignment').textContent();
  truth=evaluate(parse(formula),values(vars));
  await page.screenshot({path:join(pictures,'af2-logic-rush.png'),animations:'disabled'});
  await click(page,truth?'True target':'False target');
  assert.equal(await page.locator('#rush-score').textContent(),'10');
  await click(page,'Reload');
  await page.waitForFunction(()=>document.querySelector('#rush-reload')?.disabled===false);
  truth=evaluate(parse(await page.locator('#rush-formula').textContent()),values(await page.locator('#rush-assignment').textContent()));
  await click(page,truth?'False target':'True target');
  await heading(page,'Run complete',2);

  await go(page,'arcade/table','Truth Table Factory');
  const head=await page.locator('.factory th[scope=col]').allTextContents();
  const rows=truthTable(parse(head.at(-1))).rows;
  for(const [index,row] of rows.entries())await page.getByLabel(`Row ${index+1}, result 1`,{exact:true}).selectOption(row.values[0]?'T':'F');
  await click(page,'Check circuit');await page.getByText(/Every row is correct/).waitFor();
  await click(page,'Next round');
  await page.screenshot({path:join(pictures,'af2-truth-table.png'),animations:'disabled'});

  await go(page,'arcade/garden','Set Garden');
  const bed=await page.locator('#board-canvas .value-chip').allTextContents();
  const plants=[...new Set(bed.flatMap(value=>value.slice(value.indexOf('{')+1,-1).split(', ')))];
  for(const plant of plants)await click(page,plant);
  await click(page,'Check basket');await page.getByText(/Correct basket/).waitFor();

  await go(page,'arcade/cafe','Quantifier Café');
  const limit=Number((await page.locator('.play-formula').textContent()).match(/≥ (\d+)/)[1]);
  const orders=await page.locator('[data-order]').allTextContents();
  const firstFailure=orders.find(order=>Number(order.match(/(\d+) cups/)[1])<limit);
  if(firstFailure)await click(page,firstFailure);
  await click(page,firstFailure?'FALSE':'TRUE');
  await page.getByRole('button',{name:'Next round',exact:true}).waitFor();

  await go(page,'arcade/workshop','Function Workshop');
  await page.locator('[data-from]').first().waitFor();
  for(const input of await page.locator('[data-from]').all()){await input.click();await page.locator('[data-to]').first().click();}
  await click(page,'Check mapping');await page.getByText(/required mapping is complete/).waitFor();

  await go(page,'arcade/proof','Proof Builder');
  await page.locator('.order-list li').first().waitFor();
  for(const [start,initial] of ['Derive','Apply','Conclude'].entries()){
    const texts=await page.locator('.order-list li span').allTextContents();
    for(let i=texts.findIndex(line=>line.startsWith(initial));i>start;i--)await page.getByRole('button',{name:`Move step ${i+1} up`,exact:true}).click();
  }
  await click(page,'Check proof');
  await click(page,'Next round');
  await page.getByText(/Order the stages of an induction/).waitFor();

  await go(page,'arcade/number','Number Workshop');
  for(let i=0;i<12;i++){
    const text=(await page.locator('.play-formula').last().textContent()).match(/(\d+) = (\d+) · (\d+) \+/);
    const rem=Number(text[1])%Number(text[3]);
    await page.getByLabel('Answer',{exact:true}).fill(String(rem));
    await click(page,'Check step');
    if(!rem)break;
  }
  await page.getByText(/the greatest common divisor/).waitFor();

  await go(page,'arcade/graph','Graph Playground');
  for(const node of ['A','B','B','C','C','D'])await page.locator(`[data-vertex="${node}"]`).click();
  await click(page,'Check graph');await page.getByText(/meets the constraints/).waitFor();

  await go(page,'arcade/probability','Probability Arcade');
  const [n,min]=(await page.locator('#board-canvas h2 + p').textContent()).match(/d(\d+).*least (\d+)\?/).slice(1).map(Number);
  for(let value=min;value<=n;value++)await click(page,String(value));
  await page.getByLabel('Exact probability',{exact:true}).fill(fraction(n-min+1,n));
  await click(page,'Check probability');await page.getByText(/equally likely outcomes satisfy/).waitFor();

  await go(page,'exam','Exam preparation');
  await page.getByLabel('Duration').selectOption('0');
  await click(page,'Start examination');
  await heading(page,'Mock exam');
  await click(page,'Flag for review');
  await page.locator('[data-position="5"]').click();
  await page.getByLabel('Your written reasoning').fill(String.raw`Take \(n=2k\).`);
  await click(page,'Preview LaTeX');
  await page.locator('#latex-preview .katex').waitFor();
  await page.reload();
  assert.match(await page.getByLabel('Your written reasoning').inputValue(),/2k/);
  assert.match(await page.locator('[data-position="0"]').getAttribute('aria-label'),/flagged/);
  await click(page,'Submit exam');
  await click(page,'Submit and mark');
  await heading(page,'Exam results');
  await page.getByText(/10 marks are written work/).waitFor();
  await page.getByText('Revision plan',{exact:true}).waitFor();

  await go(page,'settings','Settings');
  await page.getByLabel('Mute all sounds').check();
  const backupRequest=page.waitForEvent('download');
  await click(page,'Export save');
  const backup=await (await backupRequest).path();
  await page.locator('#save-file').setInputFiles(backup);
  await heading(page,'Replace this study save?',2);
  await click(page,'Confirm');
  await page.getByText('Study save imported.',{exact:true}).waitFor();
  await page.locator('#save-file').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{bad')});
  await page.locator('#save-status').getByText(/JSON|property/i).waitFor();
  await page.getByText('Reset progress',{exact:true}).click();
  await click(page,'Reset AF2');
  await click(page,'Cancel');
  assert.equal(await page.getByLabel('Mute all sounds').isChecked(),true);
  await page.reload();
  assert.equal(await page.getByLabel('Mute all sounds').isChecked(),true);
  await go(page,'learn/10/10','Hasse diagrams and extremal elements');

  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  watch(mobile,failures,[]);
  await mobile.goto(url+'#af2');
  await heading(mobile,'AF2 study route');
  await mobile.evaluate(()=>document.fonts.ready);
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await mobile.screenshot({path:join(pictures,'af2-mobile.png'),fullPage:true,animations:'disabled'});
  await mobile.getByRole('link',{name:'Start learning'}).tap();
  await heading(mobile,'Statements with a truth value');
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await mobile.screenshot({path:join(pictures,'af2-mobile-lesson.png'),fullPage:true,animations:'disabled'});
  await go(mobile,'arcade/graph','Graph Playground');
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await go(mobile,'settings','Settings');
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await mobile.screenshot({path:join(pictures,'af2-mobile-settings.png'),fullPage:true,animations:'disabled'});
  assert.deepEqual(failures,[]);
  console.log('PASS Nested Pages path, desktop and mobile lessons, audio, all ten arcade games, timer and restart, Maths Lab, exam and save round trips.');
} catch(error) {
  if (process.env.GITHUB_ACTIONS) {
    const source=String(error.stack).split('\n').find(line=>/tests\/browser\.mjs:\d+/.test(line)) ?? '';
    const detail=[lastAction,error.message,source.trim()].join('\n');
    console.error('::error title=Browser verification::'+detail.replaceAll('%','%25').replaceAll('\n','%0A').replaceAll('\r','%0D'));
  }
  throw error;
} finally {
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}

function values(text) {
  return Object.fromEntries([...text.matchAll(/([A-Z][A-Z0-9_]*)\s*=\s*([TF])/g)].map(([,name,value])=>[name,value==='T']));
}
async function evaluateLogic(page) {
  return evaluate(parse(await page.locator('#logic-formula').textContent()),values(await page.locator('#logic-values').textContent()));
}
function click(page,name){lastAction='Click '+name;return page.getByRole('button',{name,exact:true}).click({timeout:6000});}
function heading(page,name,level=1){lastAction='Wait for '+name;return page.getByRole('heading',{name,level,exact:true}).waitFor({timeout:7500});}
async function go(page,route,name){
  const path=route==='home'?'af2':route.startsWith('arcade/')?'arcade/af2/'+route.slice(7):
    /^(learn|practice|lab|exam)(?:\/|$)/.test(route)?'af2/'+route:route;
  await page.goto(url+'#'+path);await heading(page,name);await page.locator('#study-content:not([aria-busy])').waitFor();
}
function watch(page,failures,requests){
  page.on('request',request=>{
    const parsed=new URL(request.url());
    if(parsed.pathname.startsWith(base))requests.push(parsed.pathname);
  });
  page.on('response',response=>{if(response.status()>=400)failures.push(response.status()+' '+response.url());});
  page.on('pageerror',error=>failures.push(error.message));
  page.on('console',entry=>{if(entry.type()==='error')failures.push(entry.text());});
}

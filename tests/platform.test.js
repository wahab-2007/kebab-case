import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, freshSave, readImport, SAVE_KEY, totalXp } from '../src/shared/store.js';
import { synthesizeCue } from '../src/shared/synth.js';
import { objectModel } from '../src/arcade/java/object-model.js';
import { counterSchedule } from '../src/arcade/java/thread-model.js';
import { syntaxQuestion } from '../src/arcade/java/syntax-bank.js';
import { matchingBrackets } from '../src/ioop2/exercises/code.js';
import { assessmentDraft, gradeAssessment } from '../src/ioop2/assessment.js';
import { selectReview } from '../src/shared/revision-data.js';

const mockStorage=()=>{
  const values=new Map();
  return {getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
};

test('legacy imports merge unrelated courses and keep device preferences',()=>{
  const storage=mockStorage();
  const store=createStore(storage);
  store.data.settings.theme='matcha';
  store.data.settings.game=.2;
  store.replace(readImport(JSON.stringify({version:1,settings:{theme:'astro'},lessons:{'w0-01':{score:4,total:4,at:2}},bosses:{}})));
  store.replace(readImport(JSON.stringify({version:1,settings:{sounds:{nav:'transition-02'}},lessons:{'1-1':{score:3,at:2}},marks:{},stats:{}})));
  const data=createStore(storage).data;
  assert.ok(data.ioop2.lessons['w0-01']);
  assert.equal(data.af2.lessons['1-1'].score,3);
  assert.equal(data.settings.theme,'matcha');
  assert.equal(data.settings.game,.2);
  assert.equal(Object.hasOwn(data.settings,'sounds'),false);
  store.reset('af2');
  assert.deepEqual(store.data.af2.lessons,{});
  assert.ok(store.data.ioop2.lessons['w0-01']);
  assert.throws(()=>readImport('{bad'),/valid JSON/);
  assert.throws(()=>readImport('{"format":"kebab-case","version":2}'),/unsupported/);
});

test('snapshot recovery retains the last valid shared save',()=>{
  const storage=mockStorage();
  const store=createStore(storage);
  store.data.settings.font='large';
  assert.equal(store.save(),true);
  store.data.settings.font='larger';
  assert.equal(store.save(),true);
  storage.setItem(SAVE_KEY,'{broken');
  assert.equal(createStore(storage).data.settings.font,'large');
  assert.equal(createStore().save(),false);
});

test('course XP counts actual mastery and caps an arcade best',()=>{
  const data=freshSave();
  data.ioop2.lessons['w0-01']={mastered:true};
  data.ioop2.seen.push('w0-01-e1');
  data.af2.xp=7;
  data.activity.javaBests.debug={score:18_000};
  assert.deepEqual(totalXp(data),{ioop2:80,af2:7,total:87});
});

test('bundled original cues synthesize distinct bounded waveforms',()=>{
  const events=['press','nav','correct','wrong','lesson','start','tick','level','best','over','target','reload'];
  const waveforms=events.map(event=>synthesizeCue(event,24_000));
  assert.equal(synthesizeCue('unknown',24_000),undefined);
  for (const cue of waveforms) {
    assert.ok(cue.length>0 && cue.length<=24_000);
    assert.ok(cue.some(value=>Math.abs(value)>.02));
    assert.ok(cue.every(value=>Math.abs(value)<.421));
    assert.equal(cue[0],0);
    assert.ok(Math.abs(cue.at(-1))<1e-6);
  }
  assert.equal(new Set(waveforms.map(cue=>cue.length)).size,waveforms.length);
});

test('aliasing shares writes until a reference is reassigned',()=>{
  const model=objectModel();
  assert.equal(model.add('a'),false);
  model.allocate('a'); model.copy('b','a'); model.add('b');
  assert.equal(model.value('a'),1);
  assert.equal(model.value('b'),1);
  model.allocate('b'); model.add('b'); model.add('b');
  assert.equal(model.value('a'),1);
  assert.equal(model.value('b'),2);
});

test('one legal worker interleaving loses an update and locking forbids it',()=>{
  const unsafe=counterSchedule(false);
  for (const id of ['A','B','A','B','A','B']) assert.equal(unsafe.advance(id),true);
  assert.equal(unsafe.finished(),true);
  assert.equal(unsafe.state.value,1);
  const safe=counterSchedule(true);
  assert.equal(safe.advance('B'),true);
  assert.equal(safe.advance('A'),false);
  for (const id of ['B','B','A','A','A']) assert.equal(safe.advance(id),true);
  assert.equal(safe.finished(),true);
  assert.equal(safe.state.value,2);
});

test('generated syntax judgments draw valid and invalid versions from the same family',()=>{
  const values=[.85,.4,.2];
  const valid=syntaxQuestion(3,0,()=>values.shift());
  const other=[.85,.4,.8];
  const invalid=syntaxQuestion(3,0,()=>other.shift());
  assert.equal(valid.answer,true);
  assert.equal(invalid.answer,false);
  assert.equal(valid.explanation,invalid.explanation);
  assert.notEqual(valid.code,invalid.code);
});

test('bracket matching ignores quoted brackets and comments',()=>{
  const example='if (test(")")) { /* ] */ work(); }';
  assert.deepEqual(matchingBrackets(example,4),[3,13]);
  assert.deepEqual(matchingBrackets(example,10),[]);
  assert.deepEqual(matchingBrackets(example,example.length),[example.length-1,15]);
});

test('assessment drafts retain flags and grade only supplied curated answers',()=>{
  const questions=[{id:'one',type:'truefalse',answer:false},{id:'two',type:'output',answer:'14'}];
  const draft=assessmentDraft('boss-1',questions,30,500);
  draft.flags[0]=true;
  draft.answers[0]=false;
  const result=gradeAssessment(questions,draft.answers);
  assert.equal(draft.deadline,30500);
  assert.equal(result.score,1);
  assert.equal(result.total,2);
  assert.equal(result.attempts,1);
});

test('mixed revision alternates courses and filters due items',()=>{
  const rows=['af2','af2','ioop2','ioop2'].map((course,i)=>({
    course,week:1,topic:'Scope',subtopic:'Scope',question:{type:'choice'},review:{due:i===3?Date.now()+100_000:0},
  }));
  assert.deepEqual(selectReview(rows,{course:'all',week:'',progress:'due'},4,()=>.5).map(row=>row.course),
    ['ioop2','af2','af2']);
});

test('known course achievements survive a save reload and unknown flags are dropped',()=>{
  const data=freshSave();
  data.activity.achievements={'ioop2-first-page':101,'af2-first-page':102,unknown:103};
  assert.deepEqual(readImport(JSON.stringify(data)).save.activity.achievements,
    {'ioop2-first-page':101,'af2-first-page':102});
});

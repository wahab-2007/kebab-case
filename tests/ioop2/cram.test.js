import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readCurriculum } from '../../scripts/read-curriculum.mjs';
import { orderedChoices } from '../../src/ioop2/cram/adapt.js';
import { buildCramBank } from '../../src/ioop2/cram/bank.js';
import { findSheetEntries, sheetEntries } from '../../src/ioop2/cram/cheat-sheet.js';
import { fixtures } from '../../src/ioop2/cram/fixtures/index.js';
import { attachFixtures } from '../../src/ioop2/cram/fixtures/model.js';
import { planCram, priorLessonMisses } from '../../src/ioop2/cram/plan.js';
import { sessionRules } from '../../src/ioop2/cram/rules.js';
import { cleanCramProgress, logCramAnswer } from '../../src/ioop2/cram/save.js';
import { cramScore, createCramSession, moveCram, submitCram } from '../../src/ioop2/cram/session.js';
import recordings from '../../src/ioop2/cram/verified-snapshots.json' with { type:'json' };
import { verifiedSnapshotTrace } from '../../src/ioop2/cram/snapshots.js';
import { traceFrames } from '../../src/ioop2/cram/trace.js';

const curriculum=await readCurriculum();
const bank=buildCramBank(curriculum,attachFixtures(fixtures,curriculum));
const lookup=new Map(bank.map(question=>[question.id,question]));

test('cram covers every teaching lesson with varied, explained and unambiguous choices',()=>{
  assert.ok(bank.length>=300&&bank.length<=500);
  assert.equal(lookup.size,bank.length);
  const covered=new Set(bank.map(question=>question.lessonId));
  assert.equal(covered.size,108);
  assert.deepEqual([...new Set(bank.map(question=>question.week))],[1,2,3,4,5,6,7,8,9]);
  assert.ok(bank.every(question=>question.explanation.trim()&&question.answer.length&&question.options.length>=2));
  for (const kind of ['trace','output','multi','bug','single','truefalse']) {
    assert.ok(bank.some(question=>question.kind===kind),kind);
  }
  const generated=bank.filter(question=>question.exercise?.type==='output');
  assert.equal(new Set(generated.map(question=>orderedChoices(question).indexOf(0))).size,4);
});

test('four modes support bookending, mixed weeks, and targeted practice',()=>{
  assert.deepEqual(planCram(bank,{mode:'learn'}),bank);
  const related=planCram(bank,{mode:'learn',related:'w8-04'});
  assert.ok(related.length>1&&related.every(item=>item.lessonId==='w8-04'));
  for (const mode of ['yield','mock']) {
    const mixed=planCram(bank,{mode,count:9,random:()=>0.2});
    assert.equal(new Set(mixed.map(question=>question.week)).size,9);
  }
  const prior=bank.find(item=>item.exercise&&item.week===5);
  const lessons=priorLessonMisses({[prior.id]:{misses:3,streak:0}},curriculum.exerciseIndex);
  const weak=planCram(bank,{mode:'weak',count:8,lessons,avoid:[prior.id],random:()=>0.2});
  assert.equal(weak[0].lessonId,prior.lessonId);
  assert.notEqual(weak[0].id,prior.id);
  assert.ok(weak.some(item=>item.lessonId!==prior.lessonId));
});

test('attempts, multi-select, timer, rules and bookmarks survive storage',()=>{
  const first=lookup.get('cram-postfix');
  const multiple=lookup.get('cram-wildcard');
  const active=createCramSession('mock',[first,multiple],30,1_000);
  assert.equal(active.deadline,31_000);
  assert.equal(submitCram(active,first,[0]).first,false);
  assert.equal(submitCram(active,first,[1]).first,false);
  assert.ok(moveCram(active,1));
  assert.equal(submitCram(active,multiple,[0,2,2]),undefined);
  assert.equal(submitCram(active,multiple,[2,0]).correct,true);
  assert.deepEqual(sessionRules(active,lookup),[]);
  assert.deepEqual(cramScore(active),{correct:2,first:1,answered:2,remaining:0,total:2});
  active.complete=true;
  assert.equal(sessionRules(active,lookup).length,2);
  assert.equal(submitCram(active,first,[0]),undefined);
  const progress=cleanCramProgress({active,bookmarks:[first.id,first.id]});
  logCramAnswer(progress,first,false);
  assert.equal(progress.topics[first.lessonId].weakness,3);
  logCramAnswer(progress,first,true);
  assert.equal(progress.topics[first.lessonId].weakness,1);
  assert.deepEqual(cleanCramProgress(JSON.parse(JSON.stringify(progress))),progress);
});

test('trace frames retain console order and mark changed values',()=>{
  const trace=traceFrames(lookup.get('cram-postfix').trace.steps);
  assert.deepEqual(trace.map(frame=>frame.line),[1,2,2,3]);
  assert.deepEqual(trace.map(frame=>frame.changed),[['x'],['x'],['y'],[]]);
  assert.deepEqual(trace.map(frame=>frame.output),['','','','6 5\n']);
});

test('cheat sheet searches summaries, definitions and Java examples',()=>{
  const sheet=sheetEntries(curriculum);
  assert.equal(new Set(sheet.filter(item=>item.week).map(item=>item.week)).size,9);
  assert.ok(findSheetEntries(sheet,'POSTFIX x++').some(item=>item.title==='Expressions and loops'));
  assert.ok(findSheetEntries(sheet,'thread visibility').some(item=>item.title==='Visibility'));
  assert.deepEqual(findSheetEntries(sheet,'unfindable-word-123'),[]);
});

test('recorded Java executions still match their displayed snippets and answers',()=>{
  assert.deepEqual(Object.keys(recordings),bank.filter(question=>question.exercise?.type==='output').map(question=>question.id));
  for (const id of Object.keys(recordings)) {
    const question=lookup.get(id);
    assert.ok(question?.code,id);
    const trace=verifiedSnapshotTrace(id,question.code);
    assert.ok(trace,id);
    const frames=traceFrames(trace.steps);
    assert.ok(frames.length>=2,id);
    const lines=question.code.split('\n');
    assert.ok(frames.slice(0,-1).every(frame=>lines[frame.line-1]?.trim()),id);
    assert.equal(frames.at(-1).output.replace(/\n$/,''),question.exercise.answer,id);
    assert.equal(verifiedSnapshotTrace(id,question.code+' '),undefined,id);
  }
});

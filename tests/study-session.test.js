import assert from 'node:assert/strict';
import test from 'node:test';
import { readCurriculum } from '../scripts/read-curriculum.mjs';
import { freshSave, readImport } from '../src/shared/store.js';
import { learningDraft, summarizeLearning } from '../src/ioop2/ui/learning-draft.js';
import { gradeExercise } from '../src/ioop2/exercises/grading.js';

test('each Java course section has exactly two new four-choice questions',async()=>{
  const course=await readCurriculum();
  for (let week=0;week<=9;week++) {
    const questions=course.inWeek(week).flatMap(lesson=>lesson.exercises).filter(item=>item.id.endsWith('-extra-mcq'));
    assert.equal(questions.length,2);
    for (const question of questions) {
      assert.equal(question.type,'single');
      assert.equal(question.options.length,4);
      assert.equal(new Set(question.options).size,4);
      assert.equal(question.options.filter((_,index)=>gradeExercise(question,index).correct).length,1);
    }
  }
});

test('Java migrates sequential drafts and keeps individual answers when revisiting',()=>{
  const questions=[{id:'a'},{id:'b'},{id:'c'}];
  const migrated=learningDraft(questions,{step:1,answer:'draft',tries:0,hint:0,
    results:[{id:'a',answer:0,tries:1,correct:true}]});
  assert.equal(migrated.responses.a.answer,0);
  assert.equal(migrated.responses.b.answer,'draft');
  migrated.responses.b.skipped=true;
  migrated.step=0;
  const restored=learningDraft(questions,JSON.parse(JSON.stringify(migrated)));
  assert.equal(restored.step,0);
  assert.equal(restored.responses.b.answer,'draft');
  const summary=summarizeLearning(questions,restored.responses);
  assert.equal(summary.score,1);
  assert.equal(summary.firstCorrect,1);
  assert.equal(summary.results[1].skipped,true);
});

test('AF2 backs up per-question answers and still reads older sequential drafts',()=>{
  const save=freshSave();
  save.af2.drafts['1-1']={stage:1,responses:[{accepted:true,given:'yes',attempts:1},{given:['first','second'],skipped:true}]};
  save.af2.drafts['1-2']={stage:1,results:[true],hint:1,given:'partial'};
  const decoded=readImport(JSON.stringify(save)).save;
  assert.equal(decoded.af2.drafts['1-1'].responses[0].accepted,true);
  assert.deepEqual(decoded.af2.drafts['1-1'].responses[1].given,['first','second']);
  assert.equal(decoded.af2.drafts['1-1'].responses[1].skipped,true);
  assert.deepEqual(decoded.af2.drafts['1-2'].results,[true]);
  assert.equal(decoded.af2.drafts['1-2'].given,'partial');
});

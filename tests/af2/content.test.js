import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBank, weeks } from '../../src/af2/course/index.js';
import { generated, grade, practiceBank } from '../../src/af2/questions.js';
import { createStore, SAVE_KEY } from '../../src/shared/store.js';
import { best, completeLesson, decodeSave, fresh, record, streak, today, unlock } from '../../src/af2/state.js';

test('every source-mapped checkpoint offers two meaningful, distinct authored questions',async()=>{
  const bank=await loadBank();
  assert.equal(weeks.length,10);
  assert.equal(bank.length,100);
  const ids=new Set();
  const prompts=new Set();
  for(const item of bank){
    assert.ok(item.summary.length>70);
    assert.ok(item.example.length>25);
    assert.ok(item.notation);
    assert.match(item.source.url,/^#af2\/learn\/(?:[1-9]|10)$/);
    assert.equal(item.questions.length,2);
    for(const q of item.questions){
      assert.ok(q.hint&&q.secondHint&&q.explanation,q.id);
      assert.ok(!ids.has(q.id),q.id);
      ids.add(q.id);
      assert.ok(!prompts.has(q.prompt),q.prompt);
      prompts.add(q.prompt);
      assert.ok(grade(q,q.answer),q.id);
      for(const wrong of q.alternatives) assert.equal(grade(q,wrong),false,q.id);
    }
  }
  assert.equal(ids.size,200);
  const all=practiceBank(bank);
  assert.equal(all.length,439);
  for(const q of all)assert.ok(grade(q,q.answer),q.id);
  console.log(`AF2 bank: ${bank.length} checkpoints, ${all.length} distinct authored and generated practice items.`);
});

test('alternate valid ordering and exact equivalent expressions are accepted',()=>{
  const proof=generated(6,2);
  assert.equal(proof.type,'order');
  assert.equal(grade(proof,proof.validOrders[0]),true);
  assert.equal(grade(proof,proof.answer.toReversed()),false);
  const expression=generated(1,0);
  assert.equal(grade(expression,'P || Q'),false);
  assert.equal(grade(expression,'!Q || !P'),true);
  assert.equal(grade({type:'numeric',answer:'1/2'},'2/4'),true);
  assert.equal(grade({type:'numeric',answer:'1/2'},''),false);
  const set={type:'set-builder', domain:[0,1,2,3,4],answer:'{x ∈ D : x ≥ 3}'};
  assert.equal(grade(set,'{4,3,3}'),true);
  assert.equal(grade(set,'x > 2'),true);
  assert.equal(grade(set,'{0,4,3}'),false);
  assert.equal(grade(set,'x = 3 && y'),false);
});

test('save stores drafts, exam answers, mistakes, bests and completions and restores the backup',async()=>{
  const entries=new Map();
  const store=createStore({getItem:key=>entries.get(key),setItem:(key,value)=>entries.set(key,value)});
  const data=store.data.af2;
  const q=(await loadBank())[0].questions[0];
  const date=new Date(2026,11,6,12);
  record(data,q,q.alternatives[0],false,date.valueOf());
  record(data,q,q.answer,true,date.valueOf()+300);
  assert.equal(data.mistakes[q.id].count,1);
  assert.equal(data.corrected,1);
  assert.ok(data.marks[q.id].due>date.valueOf());
  assert.equal(streak(data,date),1);
  assert.equal(today(date),'2026-12-06');
  completeLesson(data,'1-1',3);
  data.drafts['1-2']={stage:1,given:'T',accepted:true,attempts:1,hint:0,results:[true]};
  data.exam={items:[{question:q,marks:5,manual:false,answer:q.answer,flag:true}],position:0,deadline:0,started:Date.now(),finished:false};
  best(data,'logic-survival',{score:40,combo:10,attempted:10,correct:10});
  assert.ok(unlock(data).some(([id])=>id==='quick-paws'));
  store.save();
  data.xp++;
  store.save();
  entries.set(SAVE_KEY,'{broken');
  const restored=createStore({getItem:key=>entries.get(key)}).data.af2;
  assert.equal(restored.mistakes[q.id].given,q.alternatives[0]);
  assert.equal(restored.exam.items[0].flag,true);
  assert.equal(restored.exam.items[0].answer,q.answer);
  assert.equal(restored.lessons['1-1'].score,3);
  assert.equal(restored.quizzes[0].score,3);
  assert.deepEqual(restored.drafts['1-2'].results,[true]);
  assert.throws(()=>decodeSave(JSON.stringify({...fresh(),version:2})));
  assert.equal(decodeSave('{"version":1,"settings":{},"lessons":{"__proto__":{"at":10}}}').lessons.__proto__,Object.prototype);
});

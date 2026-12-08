import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, levelFor, logicGenerator, parse, render, seed, timeFor, truthTable, variables } from '../../src/af2/math/logic.js';
import { choose, difference, euclid, factors, fraction, graph, intersect, mapping, mod, numeric, powerSet, product, relation, subset, symmetric, union } from '../../src/af2/math/discrete.js';
import { timing } from '../../src/af2/games/timing.js';

const tables = { and:[0,0,0,1], or:[0,1,1,1], implies:[1,1,0,1], iff:[1,0,0,1] };
function reference(ast,data) {
  if (ast.op==='var') return Number(data[ast.name]);
  if (ast.op==='const') return Number(ast.value);
  if (ast.op==='not') return 1-reference(ast.child,data);
  return tables[ast.op][2*reference(ast.left,data)+reference(ast.right,data)];
}

test('all connectives match independent truth tables and nested negation is exact',()=>{
  for(const [op,pattern] of Object.entries(tables)){
    const symbol={and:'∧',or:'∨',implies:'→',iff:'↔'}[op];
    const ast=parse('P '+symbol+' Q');
    for(const p of [false,true])for(const q of [false,true])assert.equal(evaluate(ast,{P:p,Q:q}),Boolean(pattern[Number(p)*2+Number(q)]));
  }
  assert.equal(evaluate(parse('!!!P'),{P:false}),true);
  assert.equal(evaluate(parse('P -> Q -> R'),{P:false,Q:false,R:false}),true);
  assert.equal(render(parse('!P && Q || S -> R <-> P')), '(((¬P ∧ Q) ∨ S) → R) ↔ P');
});

test('parser rejects malformed input, accepts aliases and honours course precedence',()=>{
  for(const expression of ['','P Q','P & Q','(P','P ↔','P(Q)','P + Q',')P(','n'.repeat(401)])assert.throws(()=>parse(expression), Error, expression);
  assert.equal(render(parse('p || q && !r')), 'P ∨ (Q ∧ ¬R)');
  assert.equal(render(parse('p → q ↔ r')),'(P → Q) ↔ R');
  assert.equal(render(parse('p ⟷ q')),'P ↔ Q');
  assert.throws(()=>evaluate(parse('P'),{}),/Assign/);
});

test('truth tables prove equivalence, classify formulas, and surface counterexamples',()=>{
  const formula = truthTable(parse('¬(P ∧ Q)'),parse('¬P ∨ ¬Q'),parse('P ∨ ¬P'),parse('P ∧ ¬P'));
  assert.equal(formula.rows.length,4);
  for(const {values:[left,right,tautology,contradiction]} of formula.rows){
    assert.equal(left,right);
    assert.equal(tautology,true);
    assert.equal(contradiction,false);
  }
  const counterexample=truthTable(parse('P → Q'),parse('Q → P')).rows.filter(row=>row.values[0]!==row.values[1]);
  assert.equal(counterexample.length,2);
  assert.deepEqual(counterexample[0].assignment,{P:true,Q:false});
  assert.equal(truthTable(parse('⊤')).rows.length,1);
  assert.throws(()=>truthTable(parse('A ∨ B ∨ C ∨ D ∨ E ∨ G ∨ H ∨ I ∨ J')),/eight variables/);
});

test('12,000 seeded questions validate against an independent evaluator with assigned inputs',()=>{
  let truths=0;
  let count=0;
  for(let key=0;key<20;key++){
    const next=logicGenerator(seed('AF2-'+key));
    const duplicates=new Set();
    for(let n=0;n<600;n++){
      const q=next(1+n%25);
      assert.deepEqual(Object.keys(q.assignment),variables(q.ast));
      assert.equal(q.answer,Boolean(reference(q.ast,q.assignment)));
      assert.equal(q.answer,Boolean(reference(parse(q.expression),q.assignment)));
      assert.ok(q.expression.length<160);
      duplicates.add(q.key);
      truths+=Number(q.answer);
      count++;
    }
    assert.ok(duplicates.size>520,duplicates.size);
  }
  assert.equal(count,12_000);
  assert.ok(Math.abs(truths/count-.5)<.015);
  const first=logicGenerator(seed('daily'));
  const second=logicGenerator(seed('daily'));
  for(let i=0;i<30;i++)assert.deepEqual(first(8),second(8));
  for(const op of ['and','or','not','implies','iff']){
    const generate=logicGenerator(seed(op),[op]);
    for(let i=0;i<24;i++){
      const q=generate(1+i);
      assert.equal(q.answer,Boolean(reference(q.ast,q.assignment)));
      assert.equal(q.ast.op,op);
    }
  }
});

test('game progression and timers enforce floors, restarts and distinct modes',()=>{
  assert.deepEqual([0,4,5,27,120].map(levelFor),[1,1,2,6,25]);
  assert.equal(timeFor(1),10);
  assert.equal(timeFor(80),3.4);
  const perQuestion=timing('survival',50,3);
  perQuestion.round(1000,4);
  assert.equal(perQuestion.reading(4980).remaining,20);
  assert.equal(perQuestion.reading(5000).expired,true);
  perQuestion.round(6000,4);
  assert.equal(perQuestion.reading(6000).expired,false);
  const blitz=timing('blitz',1000,6);
  blitz.round(60000);
  assert.equal(blitz.reading(61000).expired,true);
  const zen=timing('zen',0,3);
  zen.round(1000);
  assert.equal(zen.reading(1e8).expired,false);
});

test('finite set and mapping operations preserve mathematical meaning',()=>{
  const a=[1,2,2],b=[2,3];
  assert.deepEqual(union(a,b),[1,2,3]);
  assert.deepEqual(intersect(a,b),[2]);
  assert.deepEqual(difference(a,b),[1]);
  assert.deepEqual(symmetric(a,b),[1,3]);
  assert.deepEqual(product(a.slice(0,2),b),[[1,2],[1,3],[2,2],[2,3]]);
  assert.deepEqual(powerSet(a),[[],[1],[2],[1,2]]);
  assert.equal(subset([],b),true);
  assert.throws(()=>powerSet(Array(9).fill(0).map((_,i)=>i)));
  assert.deepEqual(mapping(['a','b'],[1,2],[['a',2],['b',1]]),{valid:true,injective:true,surjective:true,bijective:true,image:[2,1]});
  assert.equal(mapping(['a','b'],[1,2],[['a',1],['a',2]]).valid,false);
  assert.equal(mapping(['a','b'],[1,2],[['a',1],['b',1]]).injective,false);
  assert.equal(mapping(['a'],[1,2],[['a',1]]).surjective,false);
});

test('number theory, exact rationals, graphs, and relations',()=>{
  assert.equal(mod(-7,4),1);
  assert.equal(mod(Number.MAX_SAFE_INTEGER-2,Number.MAX_SAFE_INTEGER-1),Number.MAX_SAFE_INTEGER-2);
  assert.equal(euclid(-252,105).gcd,21);
  assert.deepEqual(euclid(252,105).steps,[[252,105,2,42],[105,42,2,21],[42,21,2,0]]);
  assert.deepEqual(factors(360),[2,2,2,3,3,5]);
  assert.equal(choose(40,20),137846528820n);
  assert.equal(fraction(-6,-8),'3/4');
  assert.equal(numeric('.75'),'3/4');
  assert.equal(numeric('3/0'),null);
  assert.equal(numeric('−.125'),'-1/8');
  const a=graph(['a','b','c'],[['a','b'],['b','c']]);
  assert.equal(a.connected,true);
  assert.deepEqual(a.degrees,{a:1,b:2,c:1});
  assert.equal(graph(['a','b','c'],[['a','b']],true).connected,false);
  assert.equal(graph(['a','b','c'],[['a','b'],['b','c'],['c','a']],true).connected,true);
  assert.equal(relation(['a','b'],[['a','a'],['a','b'],['b','b']]).partialOrder,true);
  assert.equal(relation(['a','b','c'],[['a','b'],['b','c']]).transitive,false);
});

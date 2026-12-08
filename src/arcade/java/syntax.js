import { round } from './round.js';

export const syntaxFamilies = [
  n=>[`int count = ${n};`,`int count = "${n}";`,'An int stores an integer. A double-quoted literal has type String.'],
  n=>[`if (count > ${n}) { count++; }`,`if (count > ${n}) ( count++; )`,'A Java statement block uses braces. Parentheses enclose the condition.'],
  n=>[`int[] values = {${n}, ${n+1}};`,`int[] values = [${n}, ${n+1}];`,'Array initializers use braces for values. Square brackets belong in the type and index syntax.'],
  n=>[`for (int i=0; i<${n}; i++) { count += i; }`,`for (int i=0, i<${n}, i++) { count += i; }`,'The three parts of a for loop are separated by semicolons.'],
  n=>[`var names = new java.util.ArrayList<String>();\nnames.add("star ${n}");`,`var names = new java.util.ArrayList<String>();\nnames.add(${n});`,'An ArrayList<String> accepts String elements. An int literal cannot satisfy that parameter type.'],
  n=>[`java.util.function.IntUnaryOperator f = x -> x + ${n};`,`java.util.function.IntUnaryOperator f = x => x + ${n};`,'Java lambda expressions use ->. The operator accepts and returns an int.'],
  n=>[`synchronized (lock) { count += ${n}; }`,`synchronized { count += ${n}; }`,'A synchronized block names the object whose monitor the thread must hold.'],
  n=>[`try { count /= ${n}; } catch (ArithmeticException ex) { count = 0; }`,`try { count /= ${n}; } catch (ArithmeticException) { count = 0; }`,'A catch clause declares both an exception type and a parameter name.'],
];

export function syntaxQuestion(level,index,random=Math.random) {
  const maximum=Math.min(syntaxFamilies.length,3+level*2);
  const minimum=Math.max(0,level-1);
  const family=syntaxFamilies[minimum+Math.floor(random()*(maximum-minimum))];
  const n=1+Math.floor(random()*30);
  const [valid,invalid,explanation]=family(n);
  const answer=random()<.5;
  return {id:'syntax-'+index,type:'truefalse',prompt:'Does this compile inside a method where count is an int and lock is an Object?',
    code:answer?valid:invalid,answer,explanation};
}

export function mount(root,ctx,id) {
  return round(root,ctx,id,syntaxQuestion);
}

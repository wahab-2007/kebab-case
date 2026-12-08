import { evaluate, logicGenerator, parse, seed, truthTable } from './math/logic.js';
import { choose, euclid, fraction, mod, numeric, relation, setBuilder } from './math/discrete.js';
import { sourceFor, weeks } from './course/index.js';

export function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function grade(question, given) {
  switch (question.type) {
    case 'numeric': return numeric(given) !== null && numeric(given) === numeric(question.answer);
    case 'set-builder':
      try {
        const actual = setBuilder(given,question.domain);
        const expected = setBuilder(question.answer,question.domain);
        return expected.length===actual.length && expected.every(value=>actual.includes(value));
      } catch { return false; }
    case 'expression':
      try {
        return truthTable(parse(given), parse(question.answer)).rows.every(row => row.values[0] === row.values[1]);
      } catch { return false; }
    case 'multi':
      return Array.isArray(given) && given.length === question.answer.length && question.answer.every(key => given.includes(key));
    case 'order':
    case 'table':
    case 'match':
      return Array.isArray(given) && [question.answer, ...(question.validOrders ?? [])].some(answer =>
        answer.length === given.length && answer.every((entry, index) => entry === given[index]));
    default: return given === question.answer;
  }
}

const numberQuestion = (prompt, answer, hint, explanation) => ({ type: 'numeric', prompt, answer: String(answer), hint, explanation });
const choice = (prompt, answer, alternatives, hint, explanation) => ({ type: 'choice', prompt, answer, alternatives, hint, explanation });
const tf = (prompt, answer, hint, explanation) => choice(prompt, answer ? 'True' : 'False', [answer ? 'False' : 'True'], hint, explanation);

const templates = [
  (i,r) => {
    const next = logicGenerator(r);
    if (i % 7 === 0 && i > 0) return { page: 14, ...choice('Restore the missing connective in the conditional “if P, then Q”. P □ Q',
      '→',['↔','∧','∨'],'The sentence names a premise and a consequence.','→ is material implication. Its only false row has P true and Q false.') };
    if (i % 4 === 0) {
      const exp = '¬(P ∧ Q)';
      return { page: 34, type: 'expression', prompt: `Rewrite ${exp} using ∨ and negations, or give any equivalent formula.`,
        answer: '¬P ∨ ¬Q', hint: 'Apply De Morgan’s law.', explanation: 'Negate both operands and switch ∧ to ∨.' };
    }
    if (i % 4 === 1) {
      const problem = next(2);
      const { names, rows } = truthTable(problem.ast);
      return { page: 22, type: 'table', prompt: `Complete the truth table for ${problem.expression}.`, headings: names,
        rows: rows.map(row => names.map(name => row.assignment[name] ? 'T' : 'F')), answer: rows.map(row => row.values[0] ? 'T' : 'F'),
        hint: 'Evaluate the innermost parentheses in each row.', explanation: 'Each output follows from the connectives applied to that row’s assignment.' };
    }
    const q = next(1 + i % 5);
    const assigned = Object.entries(q.assignment).map(([key,value]) => key + ' = ' + (value ? 'T' : 'F')).join(', ');
    const trace = [];
    evaluate(q.ast, q.assignment, trace);
    return { page: 7, ...tf(`Evaluate ${q.expression}.${assigned ? ' Given ' + assigned + '.' : ''}`, q.answer,
      'Evaluate the deepest subexpression first.', trace.map(step => step.expression + ' gives ' + (step.answer ? 'T' : 'F')).join('. ') + '.') };
  },
  (i,r,pick) => {
    const limit = pick(4,15);
    if (i % 3 === 0) return { page: 15, ...tf(`For D = {1,…,${limit}}, does ∀x∈D ∃y∈D (y > x) hold?`, false,
      'Try the largest x.', `For x = ${limit}, the domain contains no larger y.`) };
    if (i % 3 === 1) {
      const n = pick(2,limit);
      return { page: 10, ...numberQuestion(`On D = {1,…,${limit}}, give the smallest witness to ∃x (x ≥ ${n}).`, n,
        'Look at the lower bound in the predicate.', `${n} belongs to D and meets the inequality exactly.`) };
    }
    return { page: 21, ...choice(`Negate ∀x (x < ${limit}) over the integers.`, `∃x (x ≥ ${limit})`,
      [`∀x (x ≥ ${limit})`, `∃x (x < ${limit})`], 'Swap the quantifier and negate the inequality.', 'One counterexample is enough to negate a universal.') };
  },
  (i,r,pick) => {
    const a = pick(3,10), b = pick(2,7), x = pick(2,9);
    if (i % 5 === 4) {
      const domain = Array.from({length:a+1},(_,index)=>index);
      const bound = Math.min(b,a);
      return { page: 2, type:'set-builder', domain, prompt:
        `On D = {${domain.join(', ')}}, express the subset of values at least ${bound}. Use set-builder notation or a roster.`,
        answer:`{x ∈ D : x ≥ ${bound}}`, hint:'Keep only elements meeting the lower bound.',
        explanation:`Within D, the subset is {${domain.filter(value=>value>=bound).join(', ')}}.` };
    }
    if (i % 3 === 0) return { page: 5, ...numberQuestion(`How many subsets does an ${a}-element set have?`, 2 ** a,
      'Every element has two independent choices.', `There are 2^${a} distinct subsets.`) };
    if (i % 3 === 1) return { page: 34, ...numberQuestion(`For f(x)=x+${a} and g(x)=${b}x, compute (g∘f)(${x}).`, b*(x+a),
      'Apply f before multiplying.', `f gives ${x+a}, then g gives ${b*(x+a)}.`) };
    return { page: 16, type: 'multi', prompt: `Select the elements in {1,…,${a}} ∖ {1,2}.`, options: Array.from({length:a+1},(_,n)=>String(n+1)),
      answer: Array.from({length:a-2},(_,n)=>String(n+3)), hint: 'Start with the first set, then remove 1 and 2.', explanation: `The elements remaining are 3 through ${a} inclusive.` };
  },
  (i,r,pick) => {
    const a = pick(16,120), b = pick(4,15);
    if (i % 3 === 0) {
      const { gcd, steps } = euclid(a,b);
      return { page: 48, ...numberQuestion(`Find gcd(${a},${b}).`, gcd, 'Follow the nonzero remainders.',
        steps.map(([x,y,q,t]) => `${x} = ${q}·${y} + ${t}`).join('. ') + `. The final nonzero divisor is ${gcd}.`) };
    }
    if (i % 3 === 1) return { page: 40, ...numberQuestion(`Find the least nonnegative residue of −${a} modulo ${b}.`, mod(-a,b),
      'Use the nearest multiple at or below the dividend.', `The unique residue in the range 0 to ${b-1} is ${mod(-a,b)}.`) };
    return { page: 57, ...numberQuestion(`Find the dot product of [${a},2] and [3,${b}].`, 3*a+2*b,
      'Multiply corresponding entries, then add.', `3·${a} + 2·${b} = ${3*a+2*b}.`) };
  },
  (i,r,pick) => {
    const n = pick(2,11);
    if (i % 3 === 0) return { page: 27, type: 'order', prompt: `Order a derivation of R${n} using P${n}, P${n}→Q${n}, and Q${n}→R${n}. Premises are given.`,
      answer: [`Derive Q${n} from the first two premises`, `Apply Q${n}→R${n} to Q${n}`, `Conclude R${n}`],
      hint: 'Establish Q before using the last implication.', explanation: 'The two applications of modus ponens must follow their dependencies.' };
    if (i % 3 === 1) return { page: 72, ...choice(`If divisible by ${2*n}, then even. N is even. Which conclusion is warranted?`, 'N may or may not be divisible by ' + (2*n),
      ['N is divisible by ' + (2*n), 'N must be odd'], 'A true consequent does not force its premise.', `N = 2 is already a counterexample to the reverse implication for divisor ${2*n}.`) };
    return { page: 49, type: 'match', prompt: 'Match each implication to its contrapositive.', rows: [`P${n}→Q${n}`, `Q${n}→P${n}`, `P${n}→R${n}`],
      answer: [`¬Q${n}→¬P${n}`, `¬P${n}→¬Q${n}`, `¬R${n}→¬P${n}`],
      hint: 'Reverse the direction and negate both sides.', explanation: 'The contrapositive is false on exactly the same row as the original implication.' };
  },
  (i,r,pick) => {
    const n = pick(3,14), f = pick(2,6);
    if (i % 3 === 0) return { page: 9, ...numberQuestion(`Evaluate the sum of the first ${n} positive odd numbers.`, n*n,
      'The sum of the first n odds is n².', `The induction step adds 2k+1, the difference of consecutive squares. Here ${n}² = ${n*n}.`) };
    if (i % 3 === 1) return { page: 25, ...numberQuestion(`If f(0)=${f} and f(k+1)=f(k)+3, find f(${n}).`, f+3*n, 'Each recursive step adds 3.', `There are ${n} additions of 3 to ${f}.`) };
    return { page: 7, type: 'order', prompt: `Order the stages of an induction proof for every n ≥ ${n}.`,
      answer: [`Prove P(${n})`, 'Assume P(k) for an arbitrary k in range', 'Derive P(k+1) from the hypothesis', 'Apply the induction principle'],
      validOrders: [['Assume P(k) for an arbitrary k in range', 'Derive P(k+1) from the hypothesis', `Prove P(${n})`, 'Apply the induction principle']],
      hint: 'The hypothesis precedes its use. The base and step both precede the conclusion.',
      explanation: 'The step follows its hypothesis. The base case may appear before or after the completed step.' };
  },
  (i,r,pick) => {
    const n = pick(5,14), k = pick(2,4);
    if (i % 3 === 0) return { page: 25, ...numberQuestion(`How many unordered groups of ${k} can you choose from ${n} distinct people?`, choose(n,k),
      'Use a combination since nobody has a distinct role.', `C(${n},${k}) = ${choose(n,k)}.`) };
    if (i % 3 === 1) return { page: 12, ...numberQuestion(`A has ${n} members, B has ${n+2}, and ${k} appear in both. How many are in their union?`, 2*n+2-k,
      'Remove the copy counted twice.', `${n} + ${n+2} − ${k} = ${2*n+2-k}.`) };
    return { page: 14, ...numberQuestion(`How many objects guarantee that at least two share a box among ${n} boxes?`, n+1,
      'You could put one object in each box before a repeat.', `The ${n+1}st object must join an occupied box.`) };
  },
  (i,r,pick) => {
    const sides = pick(4,12), cut = pick(2,sides-1);
    if (i % 3 === 0) return { page: 9, ...numberQuestion(`With a fair ${sides}-sided die labelled 1–${sides}, what is the probability of a result above ${cut}?`,
      fraction(sides-cut,sides), 'Count how many results exceed the cut.', `There are ${sides-cut} successful outcomes out of ${sides}.`) };
    if (i % 3 === 1) return { page: 17, ...numberQuestion(`On that fair ${sides}-sided die, conditional on rolling at least ${cut}, what is the probability of rolling exactly ${sides}?`,
      fraction(1,sides-cut+1), 'Only count the remaining outcomes after conditioning.', `Exactly one of the ${sides-cut+1} remaining faces is ${sides}.`) };
    return { page: 31, ...numberQuestion(`A fair coin pays ${cut} for heads and ${sides} for tails. Find the expected payout.`, fraction(cut+sides,2),
      'Both payouts have weight one half.', `The mean is (${cut} + ${sides})/2.`) };
  },
  (i,r,pick) => {
    const n = pick(4,18);
    if (i % 3 === 0) return { page: 4, ...numberQuestion(`An undirected graph has ${n} edges. What is the sum of degrees?`, 2*n,
      'Each edge touches two endpoints.', `The degree sum is 2 × ${n} = ${2*n}.`) };
    if (i % 3 === 1) return { page: 21, ...numberQuestion(`What is the least number of colours needed for a cycle on ${n} vertices?`, n%2 ? 3 : 2,
      'Try alternating two colours, then check the closing edge.', n%2 ? 'The odd cycle creates a conflict using two colours. A third resolves it.' : 'The even cycle alternates two colours with no conflict.') };
    return { page: 17, ...tf(`A simple connected graph with exactly two odd-degree vertices can have a closed Euler circuit, even if it has ${n} edges.`, false,
      'Pair arrivals and departures in a closed walk.', 'Two odd-degree vertices permit an open Euler trail, not a closed Euler circuit.') };
  },
  (i,r,pick) => {
    const n = pick(2,9);
    if (i % 3 === 0) return { page: 15, ...numberQuestion(`How many loops must be added to make the empty relation reflexive on a set of ${n} values?`, n,
      'There must be exactly one diagonal pair per element.', `The reflexive closure adds all ${n} loops.`) };
    if (i % 3 === 1) return { page: 16, ...choice(`Which extra pair is forced by transitive closure of {(${n},${n+1}), (${n+1},${n+2})}?`, `(${n},${n+2})`,
      [`(${n+2},${n})`, `(${n},${n})`], 'Look along the two-step path.', 'Transitivity adds the forward shortcut.') };
    const domain = ['a','b'];
    const properties = ['reflexive','symmetric','antisymmetric','transitive'];
    const pairs = domain.flatMap(a => domain.map(b => [a,b])).filter(() => r() < .65);
    const info = relation(domain,pairs);
    return { page: 8, type: 'match', prompt: `Classify the relation {${pairs.map(pair=>`(${pair.join(',')})`).join(', ')}} on {a,b}.`,
      rows: properties, options: ['Holds','Fails'], answer: properties.map(key=>info[key]?'Holds':'Fails'),
      hint: 'Check loops, reverses, distinct opposite pairs and two-step shortcuts separately.',
      explanation: properties.map(key=>`${key} ${info[key]?'holds':'fails'}`).join(', ') + '.' };
  },
];

export function generated(week, index, variant = 'standard') {
  const random = seed(`${week}/${index}/${variant}`);
  const pick = (low, high) => low + Math.floor(random() * (high - low + 1));
  const { page, ...problem } = templates[week-1](index,random,pick);
  return { ...problem, id: `gen-${week}-${index}-${variant}`, week, source: sourceFor(week,page),
    title: weeks[week-1].name, difficulty: index % 3 === 0 ? 'guided' : 'independent',
    secondHint: problem.type === 'numeric' ? 'Write down the quantities involved. Enter an exact number or a fraction.' :
      'Try a small case first, or write down the rule before choosing.' };
}

export function practiceBank(lessons) {
  const selected = [...new Set(lessons.map(lesson => lesson.week))];
  const authored = lessons.flatMap(lesson => lesson.questions);
  const seen = new Set(authored.map(q => q.prompt));
  const procedural = selected.flatMap(week => Array.from({ length: 32 }, (_, index) => generated(week,index))).filter(q => {
    if (seen.has(q.prompt)) return false;
    seen.add(q.prompt);
    return true;
  });
  return [...authored, ...procedural];
}

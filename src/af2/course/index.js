export const weeks = [
  ['Propositional logic', 'propositional-logic', 'Section 01'],
  ['Predicate logic', 'predicate-logic', 'Lecture 03'],
  ['Sets and functions', 'sets-and-functions', 'Lectures 04–05'],
  ['Sequences, integers & matrices', 'sequences-summations-integers-and-matrices', 'Lectures 06–07'],
  ['Rules of inference & proofs', 'rules-of-inference-and-methods-of-proof', 'Lectures 08–09'],
  ['Induction & recursion', 'induction-and-recursive-definitions', 'Lectures 10–12'],
  ['Counting', 'counting', 'Lectures 13–14'],
  ['Probability', 'probability', 'Lectures 15–16'],
  ['Graphs', 'graphs', 'Lecture 17'],
  ['Relations', 'relations', 'Lecture 18'],
].map(([name, slug, lectures], index) => ({ name, slug, lectures, number: index + 1, length: 10 }));

const modules = [
  () => import('./01.js'), () => import('./02.js'), () => import('./03.js'), () => import('./04.js'), () => import('./05.js'),
  () => import('./06.js'), () => import('./07.js'), () => import('./08.js'), () => import('./09.js'), () => import('./10.js'),
];
const cache = new Map();
export function sourceFor(week) {
  const topic = weeks[week - 1];
  return {
    label: `AF2 · ${topic.name}`,
    url: `#af2/learn/${week}`,
  };
}

export function readWeek(text, week) {
  return text.trim().split('\n').map((row, index) => {
    const [, title, notation, summary, example, guided, independent] = row.split('|');
    const id = `${week}-${index + 1}`;
    const source = sourceFor(week);
    const questions = [guided, independent].map((value, question) => {
      const [prompt, answer, alternatives, hint, explanation] = value.split('~');
      const type = answer.startsWith('#') ? 'numeric' : 'choice';
      return { id: `${id}-${question + 1}`, type, prompt, answer: type === 'numeric' ? answer.slice(1) : answer,
        alternatives: alternatives ? alternatives.split('¦') : [], hint, explanation, secondHint: notation,
        week, title, source, difficulty: question ? 'independent' : 'guided' };
    });
    return { id, index: index + 1, title, notation, summary, example, week, source, questions };
  });
}

export async function loadWeek(week) {
  const load = modules[week-1];
  if (!load) throw new Error('Choose a week from 1 to 10.');
  if (!cache.has(week)) cache.set(week, load().then(module => readWeek(module.default, week)));
  return cache.get(week);
}

export const loadBank = async (chosen = weeks) => (await Promise.all(chosen.map(week => loadWeek(week.number)))).flat();

import { formativeQuizzes } from '../src/ioop2/curriculum/formative/index.js';
import { reviewQuestions } from '../src/ioop2/curriculum/review/index.js';
import { readdir } from 'node:fs/promises';
import { bossQuestions } from '../src/ioop2/curriculum/bosses.js';
import { appliedPractice } from '../src/ioop2/curriculum/applied/index.js';
import { createCurriculum } from '../src/ioop2/curriculum/model.js';
import { walkthroughs } from '../src/ioop2/curriculum/walkthroughs/index.js';

export async function readCurriculum() {
  const directory = new URL('../src/ioop2/curriculum/', import.meta.url);
  const files = (await readdir(directory)).filter(name => /^week\d\d\.js$/.test(name)).sort();
  const modules = await Promise.all(files.map(name => import(new URL(name, directory))));
  return createCurriculum(modules.flatMap(item => item.default), bossQuestions, appliedPractice, walkthroughs, reviewQuestions, formativeQuizzes);
}

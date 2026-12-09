import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { exerciseProgram } from './java-output-program.mjs';
import { readCurriculum } from './read-curriculum.mjs';

const run = promisify(execFile);
const { ordered, challengeBank, byId } = await readCurriculum();
const questions = ordered.flatMap(lesson => lesson.exercises
  .filter(exercise => exercise.type === 'output')
  .map(exercise => ({ lesson, exercise })));
for (const exercises of Object.values(challengeBank)) {
  for (const exercise of exercises) {
    if (exercise.type === 'output') questions.push({ lesson: byId.get(exercise.lessonId), exercise });
  }
}
const jdk = process.env.JAVA_HOME;
const tool = name => jdk ? join(jdk, 'bin', name) : name;
const parameters = { encoding: 'utf8', timeout: 18_000, maxBuffer: 128 * 1024 };

async function verify({ lesson, exercise }, scratch) {
  const source = exerciseProgram(lesson, exercise);
  const className = /\bpublic\s+(?:final\s+)?class\s+(\w+)\b/u.exec(source)?.[1] ?? 'Main';
  const mainClass = [/^\s*package\s+([\w.]+);/m.exec(source)?.[1], className].filter(Boolean).join('.');
  const outputDir = await mkdtemp(join(scratch, exercise.id + '-'));
  const filename = join(outputDir, className + '.java');
  const options = { ...parameters, cwd: outputDir };
  await writeFile(filename, source);
  await run(tool('javac'), ['--release', '17', '-encoding', 'UTF-8', '-d', outputDir, filename], options);
  const { stdout } = await run(tool('java'), [
    '-Djava.awt.headless=true', '-Djava.io.tmpdir=' + outputDir, '-cp', outputDir, mainClass,
  ], options);
  assert.equal(stdout.replaceAll('\r\n', '\n').replace(/\n$/, ''), exercise.answer);
}

assert.ok(questions.length, 'No Java output exercises found');
const failures = [];
const scratch = await mkdtemp(join(tmpdir(), 'quest-exercises-'));
let checked = 0;
try {
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < questions.length) {
      const item = questions[next++];
      try {
        await verify(item, scratch);
        checked++;
      } catch (error) {
        failures.push(item.exercise.id + '\n' + (error.stderr?.trim() || error.message));
      }
    }
  }));
  console.log('Java 17 output exercises checked: ' + checked + '/' + questions.length);
  if (failures.length) {
    console.error(failures.join('\n\n'));
    process.exitCode = 1;
  }
} finally {
  await rm(scratch, { recursive: true, force: true });
}

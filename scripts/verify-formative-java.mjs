import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { quizB } from '../src/ioop2/curriculum/formative/b.js';
import { quizD } from '../src/ioop2/curriculum/formative/d.js';
import { quizE } from '../src/ioop2/curriculum/formative/e.js';
import { quizG } from '../src/ioop2/curriculum/formative/g.js';
import { quizH } from '../src/ioop2/curriculum/formative/h.js';

const run = promisify(execFile);
const tool = name => process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', name) : name;
const scratch = await mkdtemp(join(tmpdir(), 'formative-java-'));
const options = { encoding: 'utf8', timeout: 12000, maxBuffer: 128 * 1024 };
const source = (title, code) => ({ title, code });
const main = statements => source('Main.java', 'import java.util.*;\n'
  + 'class Main { public static void main(String[] args) throws Exception {\n' + statements + '\n} }');

async function compile(files) {
  const cwd = await mkdtemp(join(scratch, 'case-'));
  for (const { title, code } of files) await writeFile(join(cwd, title), code);
  await run(tool('javac'), ['--release', '17', ...files.map(file => file.title)], { ...options, cwd });
  return cwd;
}

async function output(files) {
  const cwd = await compile(files);
  const result = await run(tool('java'), ['-Djava.awt.headless=true', 'Main'], { ...options, cwd });
  return result.stdout.replaceAll('\r\n', '\n');
}

const optionCode = option => option.split('`')[1];
const valid = question => question.examples[0].code;
const rejects = (work, diagnostic) => assert.rejects(work, error => diagnostic.test(error.stderr));

try {
  const [b1, , b3, b4] = quizB.questions;
  await compile([source('Vehicle.java', 'public class Vehicle {}'), ...b1.examples]);
  await compile([source('Example.java', valid(b3))]);
  await rejects(compile(b4.snippets), /private access/);
  const accessible = b4.snippets.map(({ title, code }) => source(title, code.replace('private void move()', 'protected void move()')));
  await compile(accessible);
  const mismatched = accessible.map(({ title, code }) => source(title, code.replace('public void move(int speed)', '@Override public void move(int speed)')));
  await rejects(compile(mismatched), /does not override/);
  assert.equal(await output([...b4.examples, main(b4.call)]), b4.output + '\n');

  await compile([main(valid(quizD.questions[2]))]);
  const arrayText = quizE.questions[2];
  assert.match(await output([main(arrayText.code + '\n' + valid(arrayText))]),
    /^\[one, two, three\] \[Ljava\.lang\.String;@[0-9a-f]+\n\[one, two, three\]\n$/);
  assert.equal(await output([main('Thread myThread = Thread.currentThread();\n' +
    valid(quizG.questions[2]) + '\nSystem.out.println(Thread.interrupted());')]), 'true\n');

  const [bound, arrays, lambdas, click] = quizH.questions;
  for (const index of [1, 2, 3]) {
    const check = compile([source('Test.java', optionCode(bound.options[index]))]);
    if (index === bound.answer) await check;
    else await rejects(check, /error:/);
  }
  for (const [index, option] of arrays.options.entries()) {
    const check = compile([main(optionCode(option))]);
    if (index === arrays.answer) await rejects(check, /incompatible types/);
    else await check;
  }
  await compile([main(valid(lambdas))]);
  assert.match(await output([main('javax.swing.SwingUtilities.invokeAndWait(() -> {\n'
    + 'var startButton = new javax.swing.JButton("Start");\n' + click.code
    + '\nstartButton.doClick(0);\n});')]), /^\njavax\.swing\.JButton\[/);
  console.log('Verified formative Java examples and intentional errors with the Java 17 language baseline.');
} finally {
  await rm(scratch, { recursive: true, force: true });
}

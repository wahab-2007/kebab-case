import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { fixtures } from '../src/ioop2/cram/fixtures/index.js';
import { traceFrames } from '../src/ioop2/cram/trace.js';

const run = promisify(execFile);
const tool = name => process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', name) : name;
const scratch = await mkdtemp(join(tmpdir(), 'ioop2-cram-'));
const stdoutText = result => result.stdout.replaceAll('\r\n', '\n');

async function verify({ id, code, expect, trace }) {
  const cwd = await mkdtemp(join(scratch, id + '-'));
  const options = { cwd, encoding: 'utf8', timeout: 18_000, maxBuffer: 128 * 1024 };
  const filename = 'CramCase.java';
  await writeFile(join(cwd, filename), 'public class CramCase {\n'
    + 'public static void main(String[] args) throws Exception {\n' + code + '\n}\n}\n');
  const compile = () => run(tool('javac'), ['--release', '17', '-encoding', 'UTF-8', filename], options);
  if (expect.type === 'compile') {
    await assert.rejects(compile, error => error.code === 1 && error.stderr.includes(expect.error));
    assert.equal(trace, undefined, 'Compilation failures have no executed lines');
    return;
  }

  await compile();
  const execute = () => run(tool('java'), ['-Djava.awt.headless=true', 'CramCase'], options);
  const allowed = expect.possible ?? [expect.text ?? ''];
  if (expect.type === 'runtime') {
    await assert.rejects(execute, error => error.code === 1 && error.stderr.includes(expect.error) &&
      allowed.includes(stdoutText(error)));
  } else {
    assert.ok(allowed.includes(stdoutText(await execute())), 'Unexpected console output');
  }

  if (trace) {
    const source = code.split('\n');
    const frames = traceFrames(trace.steps);
    for (const frame of frames) {
      assert.ok(source[frame.line - 1]?.trim(), 'Trace refers to an existing source line');
      assert.ok(frame.why, 'Trace explains each execution step');
    }
    assert.ok(allowed.includes(frames.at(-1).output), 'Trace console agrees with JDK');
    if (expect.type === 'runtime') assert.ok(frames.at(-1).error?.includes(expect.error));
  }
}

try {
  for (const fixture of fixtures) {
    try {
      await verify(fixture);
    } catch (error) {
      throw new Error('Java verification failed for ' + fixture.id, { cause: error });
    }
  }
  console.log('Verified ' + fixtures.length + ' cram Java cases against Java 17.');
} finally {
  await rm(scratch, { recursive: true, force: true });
}

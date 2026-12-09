import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { buildCramBank } from '../src/ioop2/cram/bank.js';
import { sourceFingerprint } from '../src/ioop2/cram/fingerprint.js';
import { exerciseProgram } from './java-output-program.mjs';
import { readCurriculum } from './read-curriculum.mjs';

const run=promisify(execFile);
const tool=name=>process.env.JAVA_HOME?join(process.env.JAVA_HOME,'bin',name):name;
const curriculum=await readCurriculum();
const questions=buildCramBank(curriculum).filter(item=>item.kind==='output');
const scratch=await mkdtemp(join(tmpdir(),'cram-snapshots-'));
const helper=await mkdtemp(join(scratch,'helper-'));
const options={encoding:'utf8',timeout:22_000,maxBuffer:512*1024};
const decode=value=>Buffer.from(value,'base64').toString('utf8').replaceAll('\r\n','\n');
const outputPath=new URL('../src/ioop2/cram/verified-snapshots.json',import.meta.url);

async function capture(question) {
  const { id, code, lessonId, exercise }=question;
  const source=exerciseProgram(curriculum.byId.get(lessonId),exercise);
  const originalOffset=source.indexOf(code);
  if (originalOffset<0) return; // The wrapper rewrote detached class declarations.
  const firstLine=source.slice(0,originalOffset).split('\n').length;
  const lastLine=firstLine+code.split('\n').length-1;
  const className=/\bpublic\s+(?:final\s+)?class\s+(\w+)\b/u.exec(source)?.[1]??'Main';
  const mainClass=[/^\s*package\s+([\w.]+);/m.exec(source)?.[1],className].filter(Boolean).join('.');
  const filename=className+'.java';
  const cwd=await mkdtemp(join(scratch,id+'-'));
  await writeFile(join(cwd,filename),source);
  await run(tool('javac'),['--release','17','-g','-encoding','UTF-8','-d','.',filename],{...options,cwd});
  const { stdout }=await run(tool('java'),['--add-modules','jdk.jdi','-cp',helper,'CramSnapshots',
    mainClass,filename,String(firstLine),String(lastLine)],{...options,cwd});
  const entries=stdout.trimEnd().split('\n').map(line=>line.split('\t'));
  const [end,finalOutput='']=entries.pop();
  const expected=decode(finalOutput);
  assert.equal(end,'end');
  assert.equal(expected.replace(/\n$/,''),exercise.answer);
  let previous='';
  const frames=entries.map(([line,printed,stack,...locals])=>{
    const state={};
    for (let i=0;i<locals.length;i+=2) state[decode(locals[i])]=decode(locals[i+1]);
    const output=decode(printed);
    assert.ok(expected.startsWith(output)&&output.startsWith(previous),'Console must be a monotonic prefix');
    const print=output.slice(previous.length);
    previous=output;
    const frame=[Number(line),state,decode(stack).split('\n')];
    if (print) frame.push(print);
    return frame;
  });
  if (!frames.length) return; // The displayed source may run only in a worker or the EDT.
  return [sourceFingerprint(code),frames,expected.slice(previous.length)];
}

try {
  await run(tool('javac'),['--add-modules','jdk.jdi','-d',helper,'scripts/CramSnapshots.java'],options);
  const found=new Map();
  const failures=[];
  let next=0;
  await Promise.all(Array.from({length:4},async()=>{
    while (next<questions.length) {
      const question=questions[next++];
      try {
        const frames=await capture(question);
        if (frames) found.set(question.id,frames);
      } catch (error) {
        failures.push(question.id+' '+(error.stderr?.trim()||error.message));
      }
    }
  }));
  if (failures.length) throw new Error(failures.join('\n'));
  const data=Object.fromEntries(questions.filter(question=>found.has(question.id)).map(question=>[question.id,found.get(question.id)]));
  await writeFile(outputPath,'{\n'+Object.entries(data).map(([id,trace])=>'  '+JSON.stringify(id)+':'+JSON.stringify(trace)).join(',\n')+'\n}\n');
  console.log('Captured line and local snapshots for '+found.size+' of '+questions.length+' inherited output questions.');
} finally {
  await rm(scratch,{recursive:true,force:true});
}

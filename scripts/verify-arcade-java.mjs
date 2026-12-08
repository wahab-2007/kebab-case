import { execFile as run } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';
import { syntaxFamilies } from '../src/arcade/java/syntax-bank.js';

const execFile=promisify(run);
const javac=process.env.JAVA_HOME?join(process.env.JAVA_HOME,'bin','javac'):'javac';
const scratch=await mkdtemp(join(tmpdir(),'kebab-arcade-java-'));

try {
  const validFiles=[];
  const invalidFiles=[];
  for (const [index,family] of syntaxFamilies.entries()) {
    const [valid,invalid]=family(7);
    for (const [list,code,kind] of [[validFiles,valid,'Valid'],[invalidFiles,invalid,'Invalid']]) {
      const name=kind+index;
      const path=join(scratch,name+'.java');
      await writeFile(path,`public class ${name} { static void test() { int count=3; Object lock=new Object();\n${code}\n} }\n`);
      list.push(path);
    }
  }
  await execFile(javac,['--release','17',...validFiles],{cwd:scratch});
  for (const file of invalidFiles) {
    await assert.rejects(execFile(javac,['--release','17',file],{cwd:scratch}),error=>{
      return error.code===1 && /error:/.test(error.stderr);
    });
  }
  console.log(`Syntax Sprint: ${validFiles.length} valid examples compiled, ${invalidFiles.length} invalid examples rejected under Java 17.`);
} finally {
  await rm(scratch,{recursive:true,force:true});
}

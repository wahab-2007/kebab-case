import { execFileSync } from 'node:child_process';
import { lstat, readFile, readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';

const built = process.argv.includes('--build');
const history = process.argv.includes('--history');
const sourceTypes = new Set(['.css','.html','.js','.json','.md','.mjs','.svg','.yml','.yaml','.txt']);
const sourceFiles = new Set(['.gitignore','scripts/CramSnapshots.java']);
const buildTypes = new Set(['.css','.html','.js','.svg','.ttf','.woff','.woff2']);
const maxFileSize = 3_000_000;
const violations = [];
const pathPatterns = [/(^|\/)(\.git|attachments|node_modules|moodle|downloaded-materials)(\/|$)/i];
const textPatterns = [
  ['private academic repository link', new RegExp('github\\.com/wahab-2007/'+'frap'+'puccino','i')],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['credential-shaped value', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|sk-proj-[\w-]{30,})\b/],
  ['machine path', /(?:^|["'\s])(?:\/(?:workspace|home|Users)\/[^\s/"']+\/|[A-Z]:\\Users\\[^\s]+\\)/m],
  ['embedded document or audio', /data:(?:audio\/|application\/(?:pdf|zip|vnd\.))/i],
];

const git = args=>execFileSync('git',args,{maxBuffer:12_000_000});
const names = output=>output.toString().split('\0').filter(Boolean);

function checkFile(path, bytes, allowed, ref = '') {
  const display = ref ? `${ref.slice(0,7)} ${path}` : path;
  if (!((allowed === sourceTypes && sourceFiles.has(path)) || path === 'dist/third-party-notices.txt' || allowed.has(extname(path).toLowerCase())) ||
      pathPatterns.some(pattern=>pattern.test(path))) {
    violations.push(`${display} · unexpected file type or directory`);
    return;
  }
  if (bytes.length > maxFileSize) violations.push(`${display} · exceeds 3 MB`);
  if (bytes.subarray(0,5).toString() === '%PDF-' || bytes.subarray(0,4).equals(Buffer.from([0x50,0x4b,0x03,0x04]))) {
    violations.push(`${display} · document or archive signature`);
  }
  if (!buildTypes.has(extname(path)) || /\.(css|html|js|svg)$/.test(path)) {
    const text = bytes.toString();
    for (const [label,pattern] of textPatterns) if (pattern.test(text)) violations.push(`${display} · ${label}`);
  }
}

async function auditDirectory(directory) {
  let count=0;
  for (const entry of await readdir(directory,{withFileTypes:true})) {
    const path=join(directory,entry.name);
    if (entry.isDirectory()) count += await auditDirectory(path);
    else if (entry.isFile()) { checkFile(path,await readFile(path),buildTypes); count++; }
    else violations.push(`${path} · unexpected directory entry`);
  }
  return count;
}

const files = names(git(['ls-files','--cached','-z']));
for (const path of files) {
  const info = await lstat(path).catch(()=>null);
  if (!info?.isFile()) violations.push(`${path} · tracked file missing or not a regular file`);
  else checkFile(path,git(['show',`:${path}`]),sourceTypes);
}
if (history) {
  const inspected = new Set();
  for (const ref of git(['rev-list','HEAD']).toString().trim().split('\n')) {
    for (const entry of names(git(['ls-tree','-rz',ref]))) {
      const [meta,path] = entry.split('\t');
      const [mode,type,sha] = meta.split(' ');
      if (type!=='blob' || mode==='120000') { violations.push(`${path} · unsupported historical Git entry`); continue; }
      const key = sha+' '+path;
      if (inspected.has(key)) continue;
      inspected.add(key);
      checkFile(path,git(['cat-file','blob',sha]),sourceTypes,ref);
    }
  }
  console.log(`Audited ${inspected.size} distinct file versions in Git history.`);
}
if (built) console.log(`Audited ${await auditDirectory('dist')} production files.`);
if (violations.length) {
  console.error(violations.join('\n'));
  process.exitCode=1;
} else console.log(`Audited ${files.length} tracked files.`);

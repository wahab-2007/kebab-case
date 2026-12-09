import recordings from './verified-snapshots.json' with { type:'json' };
import { sourceFingerprint } from './fingerprint.js';

function explainLine(source) {
  const line=source.trim();
  if (/^System\.out\.print/.test(line)) return 'Java evaluates the values inside the parentheses before sending them to the console.';
  if (/^if\s*\(/.test(line)) return 'Java evaluates the condition to decide whether to enter this branch.';
  if (/^(?:for|while)\s*\(/.test(line)) return 'Java is on the loop header. Look at the current counter and condition to see whether another iteration will run.';
  if (/^return\b/.test(line)) return 'Java evaluates the return expression and sends the result back to the caller.';
  if (/\bnew\s+\w/.test(line)) return 'Java evaluates the arguments and creates a new object or array.';
  if (/(?:^|\s)[+*%/-]?=(?!=)\s*/.test(line)) return 'Java evaluates the right side and stores the result on the left. Compare the value at the following step.';
  return 'This is the next executed line. The values shown are the ones in scope when Java reaches it.';
}

export function verifiedSnapshotTrace(id, code) {
  const recording=recordings[id];
  if (!recording||sourceFingerprint(code)!==recording[0]) return;
  const lines=code.split('\n');
  const steps=recording[1].map(([line,state,stack,print])=>({line,state,stack,print,why:explainLine(lines[line-1])}));
  steps.push({state:{},print:recording[2],why:'The program has finished. The console shows its complete output.'});
  return {steps,snapshots:true};
}

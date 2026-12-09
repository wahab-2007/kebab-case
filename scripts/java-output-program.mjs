import assert from 'node:assert/strict';
import { tokenizeJava } from '../src/ioop2/exercises/grading.js';

const mainSignature = /\bpublic\s+static\s+void\s+main\s*\([^)]*\)\s*(?:throws\s+[\w.,\s]+)?\s*\{/m;

// These fragments use APIs introduced in the lesson or are run after the
// described setup. Keep the question itself unchanged so the tested text is
// exactly what the learner sees.
const imports = new Map([
  ['w7-06-f', ['javax.swing.JButton']],
  ['w7-07-e', ['javax.swing.JCheckBox']],
  ['w8-12-e', ['java.util.concurrent.ConcurrentMap', 'java.util.concurrent.ConcurrentHashMap']],
  ['w9-09-d', ['java.util.function.IntUnaryOperator']],
  ['w9-11-d', ['java.util.Comparator']],
]);

function context(id, fragment) {
  switch (id) {
    case 'w6-11-b':
      return [
        'Path original = Files.writeString(Path.of("original.txt"), "Ready");',
        'Path archived = Files.move(original, Path.of("note.txt"));',
        fragment,
      ].join('\n');
    case 'w6-12-b':
      return ['Path log = Files.createTempFile("till", ".txt");', fragment].join('\n');
    case 'w7-09-e':
      return 'SwingUtilities.invokeAndWait(() -> {\n' + fragment + '\n});';
    default:
      return fragment;
  }
}

function mainClosingOffset(source, bodyStart) {
  let depth = 1;
  let offset = bodyStart;
  for (const token of tokenizeJava(source.slice(bodyStart))) {
    if (token === '{') depth++;
    if (token === '}' && --depth === 0) return offset;
    offset += token.length;
  }
  throw new Error('Worked example has no matching main brace');
}

export function exerciseProgram(lesson, exercise) {
  assert.ok(exercise.code?.trim(), 'Output question requires Java source');
  if (mainSignature.test(exercise.code)) return exercise.code;
  const separated = exercise.code.split(/^\s*\/\/ Inside main\s*$/m);
  if (separated.length === 2) {
    const [declarations, statements] = separated;
    // Class declarations shown outside main can be nested for this standalone
    // runner. Preserve all statement text and any helper method bodies.
    const members = declarations.replace(/^class\s+/gm, 'static class ');
    return 'class Main {\n' + members + '\npublic static void main(String[] args) throws Exception {\n'
      + statements + '\n}\n}\n';
  }

  const { code } = lesson.example;
  const match = mainSignature.exec(code);
  assert.ok(match, 'Worked example requires a Java main entry point');
  const bodyStart = match.index + match[0].length;
  const supplemental = (imports.get(exercise.id) ?? []).map(name => 'import ' + name + ';\n').join('');
  const packageLine = /^(?:\s*package\s+[\w.]+;\s*)?/m.exec(code)[0].length;
  return code.slice(0, packageLine) + supplemental + code.slice(packageLine, bodyStart)
    + '\n' + context(exercise.id, exercise.code) + '\n' + code.slice(mainClosingOffset(code, bodyStart));
}


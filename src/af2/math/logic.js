const symbols = { not: '¬', and: '∧', or: '∨', implies: '→', iff: '↔' };
const aliases = { '¬': 'not', '!': 'not', '~': 'not', '∧': 'and', '&&': 'and', '∨': 'or', '||': 'or',
  '→': 'implies', '➝': 'implies', '⇒': 'implies', '->': 'implies', '↔': 'iff', '⟷': 'iff', '⇔': 'iff', '<->': 'iff' };
const precedence = { iff: 1, implies: 2, or: 3, and: 4 };

export function parse(input) {
  if (typeof input !== 'string' || input.length > 400) throw new Error('Use an expression of up to 400 characters.');
  const tokens = [];
  const tokenPattern = /\s+|<->|->|&&|\|\||[()¬!~∧∨→➝⇒↔⟷⇔⊤⊥01]|[a-zA-Z][a-zA-Z0-9_]*/y;
  let position = 0;
  while (position < input.length) {
    tokenPattern.lastIndex = position;
    const match = tokenPattern.exec(input);
    if (!match) throw new Error(`Unexpected symbol at character ${position + 1}.`);
    if (match[0].trim()) tokens.push(match[0]);
    position = tokenPattern.lastIndex;
  }
  if (!tokens.length) throw new Error('Enter a formula, for example P → (Q ∨ ¬P).');
  if (tokens.length > 150) throw new Error('Use at most 150 symbols or names.');

  let cursor = 0;
  function atom() {
    const token = tokens[cursor++];
    const upper = token?.toUpperCase();
    if (token === '(') {
      const inside = expression(1);
      if (tokens[cursor++] !== ')') throw new Error('Add a closing parenthesis.');
      return inside;
    }
    if (aliases[token] === 'not') return { op: 'not', child: atom() };
    if (['TRUE', 'T', '⊤', '1'].includes(upper)) return { op: 'const', value: true };
    if (['FALSE', 'F', '⊥', '0'].includes(upper)) return { op: 'const', value: false };
    if (upper && /^[A-Z][A-Z0-9_]*$/.test(upper)) return { op: 'var', name: upper };
    throw new Error(token ? `Expected a proposition before “${token}”.` : 'The formula ends before its next proposition.');
  }
  function expression(minimum) {
    let left = atom();
    while (precedence[aliases[tokens[cursor]]] >= minimum) {
      const op = aliases[tokens[cursor++]];
      const right = expression(precedence[op] + (op === 'implies' ? 0 : 1));
      left = { op, left, right };
    }
    return left;
  }
  const ast = expression(1);
  if (cursor !== tokens.length) throw new Error(`Expected an operator before “${tokens[cursor]}”.`);
  return ast;
}

export function render(ast, nested = false) {
  if (ast.op === 'const') return ast.value ? '⊤' : '⊥';
  if (ast.op === 'var') return ast.name;
  if (ast.op === 'not') return '¬' + render(ast.child, true);
  const text = `${render(ast.left, true)} ${symbols[ast.op]} ${render(ast.right, true)}`;
  return nested ? `(${text})` : text;
}

export function evaluate(ast, values, trace) {
  let answer;
  if (ast.op === 'const') return ast.value;
  if (ast.op === 'var') {
    if (typeof values[ast.name] !== 'boolean') throw new Error(`Assign a truth value to ${ast.name}.`);
    return values[ast.name];
  }
  if (ast.op === 'not') answer = !evaluate(ast.child, values, trace);
  else {
    const left = evaluate(ast.left, values, trace);
    const right = evaluate(ast.right, values, trace);
    switch (ast.op) {
      case 'and': answer = left && right; break;
      case 'or': answer = left || right; break;
      case 'implies': answer = !left || right; break;
      case 'iff': answer = left === right; break;
      default: throw new Error('Unsupported connective.');
    }
  }
  trace?.push({ expression: render(ast), answer });
  return answer;
}

export function variables(ast, names = new Set()) {
  if (ast.op === 'var') names.add(ast.name);
  if (ast.child) variables(ast.child, names);
  if (ast.left) {
    variables(ast.left, names);
    variables(ast.right, names);
  }
  return [...names].sort();
}

export function truthTable(...formulas) {
  const names = [...new Set(formulas.flatMap(ast => variables(ast)))].sort();
  if (names.length > 8) throw new Error('Truth tables support up to eight variables (256 rows).');
  const rows = Array.from({ length: 2 ** names.length }, (_, index) => {
    const assignment = Object.fromEntries(names.map((name, i) => [name, !(index & (1 << (names.length - i - 1)))]));
    return { assignment, values: formulas.map(ast => evaluate(ast, assignment)) };
  });
  return { names, rows };
}

export function seed(text) {
  let state = 2166136261;
  for (const char of String(text)) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = state + 0x6d2b79f5 | 0;
    let n = Math.imul(state ^ state >>> 15, 1 | state);
    n ^= n + Math.imul(n ^ n >>> 7, 61 | n);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

export const defaultOperators = ['not', 'and', 'or', 'implies', 'iff'];
export const levelFor = streak => 1 + Math.floor(streak / 5);
export const timeFor = level => Math.max(3.4, 10 - (level - 1) * .7);

export function logicGenerator(random = Math.random, enabled = defaultOperators) {
  const selected = enabled.filter(op => defaultOperators.includes(op));
  const recent = new Set();
  let turn = 0;
  const first = random() >= .5;
  function pick(items) { return items[Math.floor(random() * items.length)]; }
  return function next(level = 1) {
    const names = ['P', 'Q', 'R', 'S', 'U', 'V'].slice(0, Math.min(6, 1 + level));
    const budget = Math.min(8, level + Math.floor(Math.max(0, level - 5) / 3));
    const usual = defaultOperators.slice(0, level === 1 ? 3 : level < 4 ? 4 : 5);
    const available = selected.filter(op => usual.includes(op));
    const operators = available.length ? available : selected.length ? selected : ['and'];
    let candidate;
    const want = (turn++ % 2 === 0) === first;
    function grow(n) {
      if (!n) return random() < .14 ? { op: 'const', value: random() < .5 } : { op: 'var', name: pick(names) };
      const op = pick(operators);
      if (op === 'not') return { op, child: grow(n - 1) };
      const left = Math.floor(random() * n);
      return { op, left: grow(left), right: grow(n - 1 - left) };
    }
    for (let i = 0; i < 120; i++) {
      const ast = grow(budget);
      const assignment = Object.fromEntries(variables(ast).map(name => [name, random() < .5]));
      const expression = render(ast);
      const answer = evaluate(ast, assignment);
      if (answer !== want) continue;
      const key = expression + JSON.stringify(assignment);
      candidate = { ast, assignment, expression, answer, key, level };
      if (!recent.has(key)) break;
    }
    if (!candidate) {
      const op = pick(operators);
      const p = { op: 'var', name: 'P' };
      const ast = op === 'not' ? { op, child: p } : { op, left: p, right: { op: 'const', value: op !== 'or' && op !== 'implies' } };
      const assignment = { P: false };
      if (evaluate(ast, assignment) !== want) assignment.P = true;
      const expression = render(ast);
      candidate = { ast, assignment, expression, answer: evaluate(ast, assignment), key: expression + JSON.stringify(assignment), level };
    }
    recent.add(candidate.key);
    if (recent.size > 18) recent.delete(recent.values().next().value);
    return candidate;
  };
}

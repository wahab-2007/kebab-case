export const unique = values => [...new Set(values)];
export const intersect = (a,b) => unique(a).filter(value => b.includes(value));
export const union = (a,b) => unique([...a, ...b]);
export const difference = (a,b) => unique(a).filter(value => !b.includes(value));
export const symmetric = (a,b) => [...difference(a,b), ...difference(b,a)];
export const subset = (a,b) => a.every(value => b.includes(value));
export const product = (a,b) => a.flatMap(x => b.map(y => [x,y]));
export function powerSet(items) {
  const values = unique(items);
  if (values.length > 8) throw new Error('Use at most eight elements for a power set.');
  return values.reduce((parts, value) => [...parts, ...parts.map(set => [...set,value])], [[]]);
}

export function setBuilder(input, domain) {
  const text = String(input ?? '').trim().replaceAll('−','-');
  if (text.length > 180) throw new Error('Use a short set-builder expression.');
  const roster = /^\{\s*(-?\d+(?:\s*,\s*-?\d+)*)?\s*\}$/.exec(text);
  if (roster) return unique(roster[1]?.split(',').map(Number) ?? []);
  const predicate = /^(?:\{\s*x\s*(?:∈|in)\s*D\s*[:|]\s*)?x\s*(>=|<=|≥|≤|>|<|=|≠|!=)\s*(-?\d+)\s*\}?$/i.exec(text);
  if (!predicate || text.startsWith('{') !== text.endsWith('}')) throw new Error('Try {x ∈ D : x ≥ 3} or list the elements in braces.');
  const comparisons = { '≥':(x,n)=>x>=n, '>=':(x,n)=>x>=n, '≤':(x,n)=>x<=n, '<=':(x,n)=>x<=n,
    '>':(x,n)=>x>n, '<':(x,n)=>x<n, '=':(x,n)=>x===n, '≠':(x,n)=>x!==n, '!=':(x,n)=>x!==n };
  return domain.filter(value=>comparisons[predicate[1]](value,Number(predicate[2])));
}

export function mapping(domain, codomain, pairs) {
  const outputs = domain.map(x => unique(pairs.filter(([a]) => x === a).map(([,b]) => b)));
  const valid = pairs.every(([a,b]) => domain.includes(a) && codomain.includes(b))
    && outputs.every(values => values.length === 1);
  const image = unique(outputs.flat());
  const injective = valid && image.length === domain.length;
  const surjective = valid && subset(codomain, image);
  return { valid, injective, surjective, bijective: injective && surjective, image };
}

export function mod(a,n) {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(n) || n < 1) throw new Error('Use safe integers and a positive modulus.');
  const remainder = a % n;
  return remainder < 0 ? remainder+n : remainder || 0;
}

export function euclid(a,b) {
  if (![a,b].every(Number.isSafeInteger)) throw new Error('Enter two safe integers.');
  a = Math.abs(a);
  b = Math.abs(b);
  const steps = [];
  while (b) {
    steps.push([a,b,Math.floor(a/b),a%b]);
    [a,b] = [b,a%b];
  }
  return { gcd: a, steps };
}

export function factors(n) {
  if (!Number.isSafeInteger(n) || n < 2 || n > 10_000_000) throw new Error('Choose an integer from 2 to 10,000,000.');
  const result = [];
  for (let p = 2; p * p <= n; p++) {
    while (n % p === 0) { result.push(p); n /= p; }
  }
  if (n > 1) result.push(n);
  return result;
}

export function choose(n,k) {
  if (![n,k].every(Number.isSafeInteger) || n < 0 || n > 100 || k < 0 || k > n) throw new Error('Use 0 ≤ k ≤ n ≤ 100.');
  k = Math.min(k,n-k);
  let result = 1n;
  for (let i=1; i<=k; i++) result = result * BigInt(n-i+1) / BigInt(i);
  return result;
}

export function fraction(a,b) {
  a = BigInt(a); b = BigInt(b);
  if (b === 0n) throw new Error('A denominator must be nonzero.');
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y) [x,y] = [y,x%y];
  const sign = b < 0n ? -1n : 1n;
  a = sign*a/x; b = sign*b/x;
  return b === 1n ? String(a) : `${a}/${b}`;
}

export function numeric(input) {
  const clean = String(input).trim().replaceAll('−','-');
  if (clean.length > 48) return null;
  const rational = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(clean);
  if (rational && BigInt(rational[2])) return fraction(rational[1], rational[2]);
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean)) return null;
  const [whole,digits=''] = clean.replace(/^[+-]/,'').split('.');
  const numerator = BigInt((whole || '0') + digits) * (clean.startsWith('-') ? -1n : 1n);
  return fraction(numerator, 10n ** BigInt(digits.length));
}

export function graph(vertices, edges, directed = false) {
  const next = new Map(vertices.map(vertex => [vertex, []]));
  for (const [a,b] of edges) {
    next.get(a).push(b);
    if (!directed) next.get(b).push(a);
  }
  function reachable(start) {
    const seen = new Set([start]);
    const pending = [start];
    while (pending.length) {
      for (const item of next.get(pending.pop())) {
        if (!seen.has(item)) { seen.add(item); pending.push(item); }
      }
    }
    return seen;
  }
  const degrees = Object.fromEntries(vertices.map(vertex => [vertex, next.get(vertex).length]));
  const connected = vertices.length > 0 && (directed ? vertices : vertices.slice(0,1))
    .every(vertex => reachable(vertex).size === vertices.length);
  return { degrees, connected, reachable };
}

export function relation(domain, pairs) {
  const has = (x,y) => pairs.some(([a,b]) => a === x && b === y);
  const reflexive = domain.every(x => has(x,x));
  const symmetric = pairs.every(([x,y]) => has(y,x));
  const antisymmetric = pairs.every(([x,y]) => x === y || !has(y,x));
  const transitive = pairs.every(([x,y]) => pairs.every(([a,b]) => y !== a || has(x,b)));
  return { reflexive, symmetric, antisymmetric, transitive, equivalence: reflexive && symmetric && transitive,
    partialOrder: reflexive && antisymmetric && transitive };
}

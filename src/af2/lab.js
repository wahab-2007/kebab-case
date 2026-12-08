import { evaluate, parse, render, truthTable } from './math/logic.js';
import { choose, difference, euclid, factors, graph, intersect, mapping, mod, powerSet, product, relation, subset, symmetric, union, unique } from './math/discrete.js';
import { keys } from './exercise.js';
import { button, download, escape, header } from './ui.js';

const tabs = [['logic','Logic'],['sets','Sets'],['function','Functions'],['number','Number theory'],['graph','Graphs'],['relation','Relations']];
const text = (name,label,value = '',extra = '') => `<label class="field">${label}<input type="text" name="${name}" value="${escape(value)}" class="math" ${extra}></label>`;
const sequence = value => {
  const entries = String(value ?? '').replace(/^[{]|[}]$/g,'').split(',').map(item=>item.trim()).filter(Boolean);
  if (entries.length>25 || entries.some(item=>item.length>20)) throw new Error('Use up to 25 comma-separated elements, with at most 20 characters each.');
  return unique(entries);
};
const notation = entries => '{' + entries.map(item=>Array.isArray(item)?`(${item.join(', ')})`:item).join(', ') + '}';
const readPairs = input => {
  const pairs = String(input??'').split(',').map(item=>item.trim()).filter(Boolean).map(item=>item.split(/[:→]/).map(key=>key.trim()));
  if (pairs.length>60 || pairs.some(pair=>pair.length!==2 || !pair.every(Boolean))) throw new Error('Use up to 60 comma-separated pairs such as a:1, b:2.');
  return pairs;
};
const yes = value => value ? 'Yes' : 'No';
const list = entries => `<dl class="result-list">${entries.map(([term,value])=>`<div><dt>${escape(term)}</dt><dd class="math">${escape(value)}</dd></div>`).join('')}</dl>`;

export function show(ctx) {
  const tab = tabs.some(([id])=>id===ctx.parts[0]) ? ctx.parts[0] : 'logic';
  ctx.root.innerHTML = `${header('Maths Lab')}
    <nav class="row lab-tabs" aria-label="Math tools">${tabs.map(([id,label])=>`<a href="#af2/lab/${id}" ${id===tab?'aria-current="page"':''}>${label}</a>`).join('')}</nav>
    <div class="layout-two"><section id="tool-form" class="paper"></section><section id="tool-result" class="paper stack" aria-live="polite"></section></div>`;
  const root = ctx.root.querySelector('#tool-form');
  const result = ctx.root.querySelector('#tool-result');
  if (tab==='logic') return logic(root,result,ctx);
  const tools = {
    sets: ['Set calculator', text('a','Set A','1, 2, 3')+text('b','Set B','2, 3, 4')+text('u','Universal set U','1, 2, 3, 4, 5'), values=>{
      const a = sequence(values.get('a')), b = sequence(values.get('b')), u = sequence(values.get('u'));
      if (!subset(a,u)) throw new Error('Make A a subset of U before taking its complement.');
      return list([['A ∪ B',notation(union(a,b))],['A ∩ B',notation(intersect(a,b))],['A ∖ B',notation(difference(a,b))],
        ['Aᶜ',notation(difference(u,a))],['A △ B',notation(symmetric(a,b))],['A ⊆ B',yes(subset(a,b))],
        ['A × B',notation(product(a,b))],['𝒫(A)',notation(powerSet(a).map(notation))]]);
    }],
    function: ['Function visualiser', text('a','Domain','a, b, c')+text('b','Codomain','1, 2, 3')+text('pairs','Pairs (source:target)','a:2, b:1, c:3'), values=>{
      const a = sequence(values.get('a')), b = sequence(values.get('b')), pairs = readPairs(values.get('pairs'));
      if (a.length>12 || b.length>12) throw new Error('The mapping diagram supports at most 12 elements per column.');
      if (!pairs.every(([x,y])=>a.includes(x)&&b.includes(y))) throw new Error('Every pair must use an element from each declared set.');
      const info = mapping(a,b,pairs);
      const max = Math.max(a.length,b.length,1);
      const line = (x,y) => `<line x1="72" y1="${34+a.indexOf(x)*34}" x2="245" y2="${34+b.indexOf(y)*34}"/>`;
      const column = (data,x) => data.map((name,index)=>`<text x="${x}" y="${39+index*34}" text-anchor="middle">${escape(name)}</text>`).join('');
      return `<svg class="map-preview" viewBox="0 0 320 ${max*34+34}" aria-label="Arrows from domain on the left to codomain on the right">${pairs.map(([x,y])=>line(x,y)).join('')}${column(a,41)}${column(b,277)}</svg>`+
        list([['Function',yes(info.valid)],['Injective',yes(info.injective)],['Surjective',yes(info.surjective)],['Bijective',yes(info.bijective)],
          ['Image',notation(info.image)],['Inverse',info.bijective?notation(pairs.map(([a,b])=>[b,a])):'No inverse as a function on the full codomain']]);
    }],
    number: ['Number workshop', text('a','Integer a','84')+text('b','Positive integer b','18')+text('n','Combination n','8')+text('k','Combination k','3'), values=>{
      const a = Number(values.get('a')), b = Number(values.get('b'));
      if (!values.get('a').trim() || !values.get('b').trim()) throw new Error('Enter both integers.');
      const gcd = euclid(a,b);
      return list([['a mod b',mod(a,b)],['gcd(a,b)',gcd.gcd],
        ['Prime factors of |a|',Math.abs(a)>1 && Math.abs(a)<=10_000_000?factors(Math.abs(a)).join(' × '):'Available for 2 ≤ |a| ≤ 10,000,000'],
        ['C(n,k)',choose(Number(values.get('n')),Number(values.get('k')))],
        ['Euclidean steps', gcd.steps.map(([x,y,q,r])=>`${x} = ${q}·${y} + ${r}`).join(' · ') || 'No divisions required']]);
    }],
    graph: ['Graph analyser', text('vertices','Vertices','A, B, C, D')+text('pairs','Edges (start:end)','A:B, B:C, C:D')+'<label><input type="checkbox" name="directed"> Directed graph</label>', values=>{
      const vertices = sequence(values.get('vertices'));
      const directed = values.has('directed');
      const original = readPairs(values.get('pairs'));
      if (original.some(([a,b])=>!vertices.includes(a)||!vertices.includes(b)||a===b)) throw new Error('Use distinct, declared endpoints in a simple graph.');
      const edges = unique(original.map(pair=>JSON.stringify(directed?pair:pair.toSorted()))).map(item=>JSON.parse(item));
      const info = graph(vertices,edges,directed);
      return list([[directed?'Strongly connected':'Connected',yes(info.connected)],['Edges',edges.length],
        ...Object.entries(info.degrees).map(([vertex,degree])=>[vertex+(directed?' out-degree':' degree'),degree]),
        ...vertices.map(vertex=>['Reachable from '+vertex,notation([...info.reachable(vertex)])])]);
    }],
    relation: ['Relation analyser', text('vertices','Domain','a, b')+text('pairs','Pairs (source:target)','a:a, b:b, a:b'), values=>{
      const vertices = sequence(values.get('vertices'));
      const pairs = readPairs(values.get('pairs'));
      if (pairs.some(pair=>!pair.every(value=>vertices.includes(value)))) throw new Error('Every pair must use elements of the given domain.');
      return list(Object.entries(relation(vertices,pairs)).map(([term,value])=>[term,yes(value)]));
    }],
  };
  const [title, form, compute] = tools[tab];
  root.innerHTML = `<h2>${title}</h2><form class="stack">${form}<button class="button primary">Calculate</button></form>`;
  const input = root.querySelector('form');
  function calculate() {
    try { result.innerHTML = '<h2>Results</h2>'+compute(new FormData(input)); }
    catch (error) { result.innerHTML = `<div class="feedback error">${escape(error.message)}</div>`; }
  }
  input.onsubmit = event=>{ event.preventDefault(); calculate(); };
  calculate();
}

function logic(root, result, ctx) {
  root.innerHTML = `<h2>Propositional logic</h2><form class="stack">
    ${text('expression','Formula','¬(P ∧ Q)','maxlength="400"')}
    ${keys(['¬','∧','∨','→','↔','⊤','⊥','(',')'])}
    ${text('compare','Compare with (optional)','¬P ∨ ¬Q','maxlength="400"')}
    <details class="card"><summary>Formula syntax</summary><div><p>Unicode and ASCII work. Precedence is ¬, ∧, ∨, →, ↔. Chained implications group to the right.</p></div></details>
    <button class="button primary">Build truth table</button></form>`;
  const form = root.querySelector('form');
  let activeInput = form.elements.expression;
  for (const input of [form.elements.expression,form.elements.compare]) input.onfocus = ()=>{ activeInput=input; };
  for (const key of form.querySelectorAll('[data-symbol]')) key.onclick=()=>{
    activeInput.setRangeText(key.dataset.symbol,activeInput.selectionStart,activeInput.selectionEnd,'end');
    activeInput.focus();
  };
  function calculate() {
    try {
      const first = parse(form.elements.expression.value);
      const otherText = form.elements.compare.value.trim();
      const formulas = otherText ? [first,parse(otherText)] : [first];
      const { names,rows } = truthTable(...formulas);
      const bad = otherText && rows.find(row=>row.values[0]!==row.values[1]);
      const totalTrue = rows.filter(row=>row.values[0]).length;
      const kind = totalTrue===rows.length ? 'Tautology' : totalTrue===0 ? 'Contradiction' : 'Satisfiable, and false on at least one row';
      const heads = [...names,...formulas.map(ast=>render(ast))];
      const display = row => [...names.map(name=>row.assignment[name]),...row.values].map(value=>value?'T':'F');
      const table = rows.map((row,index)=>`<tr><th scope="row"><button type="button" class="button small" data-trace="${index}">${index+1}</button></th>${display(row).map(item=>`<td>${item}</td>`).join('')}</tr>`).join('');
      result.innerHTML = `<h2>Truth table</h2><p><strong>${kind}</strong>${otherText?bad?' · Different truth tables':' · Logically equivalent':''}</p>
        ${bad?`<p class="feedback hint">Counterexample: ${escape(names.map(name=>name+' = '+(bad.assignment[name]?'T':'F')).join(', ') || 'constant formulas')}.</p>`:''}
        <div class="table-scroll"><table class="math"><thead><tr><th scope="col">Row</th>${heads.map(head=>`<th scope="col">${escape(head)}</th>`).join('')}</tr></thead><tbody>${table}</tbody></table></div>
        <details class="card" id="trace-details"><summary>Show row evaluation</summary><div id="logic-trace"></div></details><div class="row">${button('Copy table','small','data-export="copy"')}${button('Markdown','small','data-export="md"')}${button('LaTeX','small','data-export="tex"')}</div>`;
      function traceAt(index) {
        const items = [];
        const answer = evaluate(first,rows[index].assignment,items);
        result.querySelector('#logic-trace').innerHTML = `<h3>Row ${index+1} · ${answer?'True':'False'}</h3>
          <ol>${items.length?items.map(step=>`<li class="math">${escape(step.expression)} gives <strong>${step.answer?'T':'F'}</strong></li>`).join(''):'<li>The formula is an atom. Read its assigned value directly.</li>'}</ol>`;
      }
      for (const row of result.querySelectorAll('[data-trace]')) row.onclick=()=>{
        traceAt(Number(row.dataset.trace));
        result.querySelector('#trace-details').open=true;
      };
      traceAt(0);
      const md = [heads,heads.map(()=> '---'),...rows.map(display)].map(row=>'| '+row.join(' | ')+' |').join('\n');
      const latexSymbols = { '¬':'\\neg ', '∧':'\\land ', '∨':'\\lor ', '→':'\\to ', '↔':'\\leftrightarrow ', '⊤':'\\top ', '⊥':'\\bot ', '_':'\\_' };
      const tex = '\\begin{array}{'+'c'.repeat(heads.length)+'}\n'+[heads,...rows.map(display)]
        .map(row=>row.map(item=>item.replace(/[¬∧∨→↔⊤⊥_]/g,symbol=>latexSymbols[symbol])).join(' & ')).join(' \\\\\n')+'\n\\end{array}\n';
      for (const control of result.querySelectorAll('[data-export]')) control.onclick = async ()=>{
        if (control.dataset.export==='copy') {
          try { await navigator.clipboard.writeText(md); ctx.announce('Truth table copied.'); }
          catch { download('truth-table.md',md); }
        } else if (control.dataset.export==='md') download('truth-table.md',md);
        else download('truth-table.tex',tex);
      };
    } catch (error) { result.innerHTML = `<div class="feedback error"><strong>Check the formula</strong><p>${escape(error.message)}</p></div>`; }
  }
  form.onsubmit = event=>{ event.preventDefault(); calculate(); };
  calculate();
}

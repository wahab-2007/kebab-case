import { header, escape, link } from './ui.js';
import { weeks } from './course/index.js';

const notes = [
  ['Proposition','A declarative claim with a fixed truth value. A question or an open predicate is not yet a proposition.','P → Q fails only when P is true and Q is false.','logic'],
  ['Quantifier','∀ requires every member of the chosen domain to satisfy the predicate. ∃ requires at least one witness.','Negating ∀x P(x) gives ∃x ¬P(x).','logic'],
  ['Function','A mapping with exactly one output in the codomain for every domain element.','Injective means no two inputs share an output. Surjective means every codomain element is reached.','function'],
  ['Summation','A sum whose index, starting value, and ending value determine which terms are added.','∑ from i=1 to 3 of 2i equals 2+4+6=12.','number'],
  ['Proof','A chain of justified steps from assumptions to a conclusion. A counterexample refutes a universal claim.','From P and P → Q, modus ponens gives Q.'],
  ['Induction','Prove a base case, then prove that the claim at k implies the claim at k+1.','A proof with a step of two usually needs two consecutive base cases.'],
  ['Combination','An unordered selection of k distinct objects from n possibilities.','Choose(n,k)=n!/(k!(n−k)!). If order matters, use n!/(n−k)!.','number'],
  ['Conditional probability','The probability of A given B is P(A∩B)/P(B) when P(B)>0.','Independence gives P(A∩B)=P(A)P(B). Mutually exclusive events need not be independent.'],
  ['Graph','A set of vertices and edges. A path joins vertices by following edges.','For a finite undirected graph, the sum of vertex degrees is twice the number of edges.','graph'],
  ['Equivalence relation','A relation that is reflexive, symmetric, and transitive.','Every equivalence relation partitions the underlying set into equivalence classes.','relation'],
];

export function show(ctx) {
  ctx.root.innerHTML=`${header('AF2 reference')}<label class="field reference-search">Find a topic or symbol
    <input type="search" placeholder="Try quantifier or ∃"></label><div class="reference-grid" aria-live="polite"></div>`;
  const input=ctx.root.querySelector('input');
  const results=ctx.root.querySelector('.reference-grid');
  function draw() {
    const query=input.value.trim().toLowerCase();
    results.innerHTML=notes.map(([term,definition,example,lab],index)=>{
      const week=weeks[index];
      if (!`${term} ${definition} ${example} ${week.name}`.toLowerCase().includes(query)) return '';
      return `<article class="paper stack"><small>Week ${week.number} · ${escape(week.name)}</small><h2>${escape(term)}</h2>
        <p>${escape(definition)}</p><p class="math">${escape(example)}</p>
        <div class="row">${link('View checkpoints','learn/'+week.number,'small',false)}
        ${lab?link('Maths Lab','lab/'+lab,'small',false):''}</div></article>`;
    }).join('') || '<p>No matching concepts.</p>';
  }
  input.oninput=draw;
  draw();
}

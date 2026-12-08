const af2 = [
  ['logic','Infinite Propositional Logic','Logic','All levels','Evaluate an endless stream of formulas across five modes.',()=>import('../af2/games/logic-game.js'),'bolt'],
  ['rush','Logic Rush','Logic','Fast','Aim at a moving answer. One incorrect answer ends the run.',()=>import('../af2/games/rush.js'),'game'],
  ['table','Truth Table Factory','Truth tables','Progressive','Complete a circuit’s missing cells one row at a time.',()=>import('../af2/games/table.js'),'logic'],
  ['garden','Set Garden','Sets','Progressive','Pick elements from a Venn diagram.',()=>import('../af2/games/garden.js'),'sprout'],
  ['cafe','Quantifier Café','Quantifiers','Progressive','Find witnesses and counterexamples in finite domains.',()=>import('../af2/games/cafe.js'),'cup'],
  ['workshop','Function Workshop','Functions','Progressive','Build functions that satisfy measurable properties.',()=>import('../af2/games/workshop.js'),'graph'],
  ['proof','Proof Builder','Proofs','Progressive','Assemble argument and induction steps.',()=>import('../af2/games/proof.js'),'book'],
  ['number','Number Workshop','Integers','Progressive','Solve puzzles about residues, factors, and Euclid’s algorithm.',()=>import('../af2/games/number.js'),'number'],
  ['graph','Graph Playground','Graph theory','Progressive','Connect vertices to solve construction puzzles.',()=>import('../af2/games/graph.js'),'graph'],
  ['probability','Probability Arcade','Probability','Progressive','Calculate exact odds for dice, coins, and cards.',()=>import('../af2/games/probability.js'),'star'],
];
const java = [
  ['syntax','Syntax Sprint','Java syntax','Progressive','Decide whether short Java fragments compile.',()=>import('./java/syntax.js'),'bolt'],
  ['debug','Debug Dungeon','Debugging','Progressive','Find the cause of a compile-time or run-time bug.',()=>import('./java/debug.js'),'game'],
  ['builder','Code Builder','Program structure','Progressive','Assemble programs in an order that makes sense.',()=>import('./java/builder.js'),'book'],
  ['objects','Object Factory','Reference semantics','Guided','Connect variables to objects and observe the effect of aliasing.',()=>import('./java/objects.js'),'graph'],
  ['threads','Thread Traffic','Concurrency','Advanced','Plan two worker schedules and spot a lost update.',()=>import('./java/threads.js'),'logic'],
];
const make=(course,table)=>table.map(([id,title,topic,difficulty,description,load,art])=>({course,id,title,topic,difficulty,description,load,art,route:`${course}/${id}`}));
export const catalog = [...make('af2',af2),...make('ioop2',java)];

export function highScore(data,{course,id}) {
  if (course==='ioop2') return data.activity.javaBests[id]?.score ?? 0;
  if (id==='logic') return Math.max(0,...Object.entries(data.af2.bests).filter(([key])=>key.startsWith('logic-')).map(([,item])=>item.score));
  return data.af2.bests[id]?.score ?? 0;
}

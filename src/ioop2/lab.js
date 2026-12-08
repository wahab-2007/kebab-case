import { escape, link } from '../shared/ui.js';
import { createCodeBlock, mountExercise } from './exercises/index.js';

const labs = {
  loop: {
    title:'Loop trace',code:'int sum = 0;\nfor (int i = 1; i <= 3; i++) {\n    sum += i;\n}',
    states:[
      ['Before the loop','sum = 0','The accumulator starts at zero.'],
      ['i = 1','sum = 1','The first iteration adds 1.'],
      ['i = 2','sum = 3','The second iteration adds 2 to the earlier total.'],
      ['i = 3','sum = 6','The third iteration adds 3.'],
      ['i = 4','sum = 6','The test is false, so the loop body does not run.'],
    ],
  },
  array: {
    title:'Arrays and lists',code:'int[] fixed = {8, 9};\nvar list = new java.util.ArrayList<>(java.util.List.of(8, 9));\nfixed[0] = 4;\nlist.add(4);\nlist.remove(0);',
    states:[
      ['Initial values','fixed = [8, 9] · list = [8, 9]','Both sequences currently contain two values.'],
      ['Replace an array element','fixed = [4, 9] · list = [8, 9]','An array’s length stays fixed when a value changes.'],
      ['Append to the list','fixed = [4, 9] · list = [8, 9, 4]','ArrayList can change size; add appends at the end here.'],
      ['Remove index zero','fixed = [4, 9] · list = [9, 4]','remove(int) removes by index and shifts later elements left.'],
    ],
  },
  objects: {
    title:'Objects and references',code:'var a = new java.awt.Point(1, 2);\nvar b = a;\nb.x = 7;\nb = new java.awt.Point(3, 4);',
    states:[
      ['Allocate an object','a → Point 1 (1, 2)','new creates one point and returns its reference.'],
      ['Copy the reference','a, b → Point 1 (1, 2)','Assigning a reference does not create another point.'],
      ['Write through b','a, b → Point 1 (7, 2)','Both variables still point to the same object.'],
      ['Assign a new reference','a → Point 1 (7, 2) · b → Point 2 (3, 4)','Reassigning b does not move a to the new object.'],
    ],
  },
};
const fix = {
  id:'lab-compiler-fix',type:'fix',prompt:'Return the length as an int. Fix the method body.',
  code:'static int sizeOf(String text) {\n    return text.length;\n}',
  answer:'static int sizeOf(String text) {\n    return text.length();\n}',
  hint:'String exposes length as a method. Methods require parentheses.',
  explanation:'Arrays use the length field. A String’s length is returned by the length() method.',
};
const resources=[
  ['Common errors','NullPointerException means you used a null reference where an object was required. IndexOutOfBoundsException means an index is outside the permitted range. A compiler error prevents execution altogether.'],
  ['Operators','Use == for primitive value equality or reference identity. Use equals to compare object contents when the class defines it. && and || may skip their right-hand operand.'],
  ['Collections','A List preserves order and permits duplicates. A Set tracks unique elements. A Map associates keys with values. Iteration order depends on the implementation.'],
];

export function showLab(ctx) {
  ctx.root.innerHTML=`<div class="stack">
    <p class="muted">Step through precomputed traces and check a curated code repair.</p>
    <div class="row" role="group" aria-label="Java Lab tools">${Object.entries(labs).map(([id,{title}])=>
      `<button class="button small" type="button" data-lab="${id}">${escape(title)}</button>`).join('')}<button class="button small" data-lab="fix">Compiler help</button></div>
    <div class="lab-tool"></div>
    <section class="paper stack"><h2>Quick reference</h2>${resources.map(([title,text])=>`<details class="worked-example"><summary>${escape(title)}</summary><p>${escape(text)}</p></details>`).join('')}
      <div class="row">${link('Java glossary','ioop2/glossary','small',false)}${link('Java reference','ioop2/library','small',false)}${link('Object Factory','arcade/ioop2/objects','small',false)}</div>
    </section>
  </div>`;
  const tool=ctx.root.querySelector('.lab-tool');
  let exercise;
  function choose(id) {
    exercise?.destroy();
    for (const button of ctx.root.querySelectorAll('[data-lab]')) button.setAttribute('aria-pressed',String(button.dataset.lab===id));
    if (id==='fix') {
      tool.innerHTML='<section class="paper" data-lab-exercise></section>';
      exercise=mountExercise(tool.firstElementChild,fix,{onCheck:result=>ctx.play(result.correct?'correct':'wrong')});
      return;
    }
    const {title,code,states}=labs[id];
    tool.innerHTML=`<section class="layout-two"><article class="paper"><h2>${escape(title)}</h2><div data-program></div></article>
      <article class="paper stack"><div aria-live="polite" data-state></div><div class="row">
        <button class="button" data-prev>Previous step</button><button class="button primary" data-next>Next step</button>
      </div></article></section>`;
    tool.querySelector('[data-program]').append(createCodeBlock(code));
    let index=0;
    const previous=tool.querySelector('[data-prev]');
    const next=tool.querySelector('[data-next]');
    const render=()=>{
      const [action,values,why]=states[index];
      tool.querySelector('[data-state]').innerHTML=`<small>Step ${index+1} of ${states.length}</small><h2>${escape(action)}</h2><p><code>${escape(values)}</code></p><p>${escape(why)}</p>`;
      previous.disabled=index===0;
      next.disabled=index===states.length-1;
    };
    previous.onclick=()=>{index--;render();};
    next.onclick=()=>{index++;render();};
    render();
  }
  for (const button of ctx.root.querySelectorAll('[data-lab]')) button.onclick=()=>choose(button.dataset.lab);
  ctx.cleanup(()=>exercise?.destroy());
  choose('loop');
}

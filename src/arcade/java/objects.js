import '../../ioop2/ui/style.css';
import { button, escape } from '../../shared/ui.js';
import { personalBest } from './round.js';

export function objectModel() {
  const objects=[];
  const pointers={a:null,b:null};
  const names=new Set(Object.keys(pointers));
  return {
    objects,pointers,
    allocate(name) {
      if (!names.has(name) || objects.length>=12) return false;
      objects.push({id:objects.length+1,value:0});
      pointers[name]=objects.length;
      return true;
    },
    copy(to,from) {
      if (!names.has(to) || !names.has(from)) return false;
      pointers[to]=pointers[from];
      return true;
    },
    add(name) {
      if (!names.has(name) || !pointers[name]) return false;
      objects[pointers[name]-1].value++;
      return true;
    },
    value(name) { return names.has(name)&&pointers[name]?objects[pointers[name]-1].value:null; },
  };
}

const missions=[
  ['Make two references alias','Create a counter for a, then copy a into b.',
    ({pointers})=>pointers.a!==null && pointers.a===pointers.b],
  ['Change the shared object','Make both references observe value 2 by adding through b.',
    model=>model.pointers.a===model.pointers.b && model.value('a')===2],
  ['Separate the references','Assign b a new counter with value 1 while a still reads 2.',
    model=>model.pointers.a!==model.pointers.b && model.value('a')===2 && model.value('b')===1],
];
const actions=[
  ['new-a','a = new Counter()'],['new-b','b = new Counter()'],['b-a','b = a'],['a-b','a = b'],['add-a','a.increment()'],['add-b','b.increment()'],
];

export function mount(root,ctx,id) {
  let model=objectModel();
  let step=0;
  let feedback='Each new counter starts at zero.';
  let completed=false;
  function draw(focus) {
    const [title,description]=missions[Math.min(step,missions.length-1)];
    root.innerHTML=`<section class="paper stack"><div class="game-bar"><span>Mission <strong>${Math.min(step+1,missions.length)}/${missions.length}</strong></span>
        <span>Score <strong>${step*10}</strong></span><span>Best <strong>${ctx.store.data.activity.javaBests[id]?.score??0}</strong></span></div>
      <div><h2>${completed?'Factory complete':title}</h2><p>${completed?'You modelled aliasing and reassignment.':description}</p></div>
      <div class="model-layout"><div><h3>References</h3><div class="model-board">
        ${Object.entries(model.pointers).map(([name,key])=>`<div class="model-tile"><code>${name} → ${key?'Counter '+key:'null'}</code></div>`).join('')}</div></div>
        <div><h3>Objects</h3><div class="model-board">
        ${model.objects.map(({id:key,value})=>`<div class="model-tile"><strong>Counter ${key}</strong><br><code>value = ${value}</code>${Object.values(model.pointers).includes(key)?'':'<br><small>No references</small>'}</div>`).join('')||'<p>No objects allocated.</p>'}</div></div></div>
      ${completed?'':`<div class="row">${actions.map(([value,label])=>button(label,'small',`data-operation="${value}"`)).join('')}</div>`}
      <p class="model-peek" role="status">${escape(feedback)}</p>
      <div class="row">${completed?'':button('Check mission','primary','data-check-model')}${button('Restart','secondary','data-model-restart')}</div></section>`;
    for (const control of root.querySelectorAll('[data-operation]')) control.onclick=()=>{
      const op=control.dataset.operation;
      const [kind,name]=op.split('-');
      const result=kind==='new'?model.allocate(name):kind==='add'?model.add(name):model.copy(kind,name);
      feedback=result?control.textContent:kind==='add'?'Calling a method through null would throw NullPointerException.':'Restart to allocate more counters.';
      ctx.recordPlay();
      ctx.play(result?'select':'wrong');
      draw(`[data-operation="${op}"]`);
    };
    const check=root.querySelector('[data-check-model]');
    if (check) check.onclick=()=>{
      if (!missions[step][2](model)) {
        feedback='This state does not meet the mission yet. Compare the references and their values.';
        ctx.play('wrong');
        draw('[data-check-model]');
        return;
      }
      step++;
      completed=step===missions.length;
      personalBest(ctx,id,step*10);
      ctx.save({study:true});
      ctx.play(completed?'best':'correct');
      feedback=completed?'All three missions complete.':'Mission complete.';
      draw(completed?'[data-model-restart]':'[data-check-model]');
    };
    root.querySelector('[data-model-restart]').onclick=()=>{
      model=objectModel();step=0;completed=false;feedback='Each new counter starts at zero.';
      ctx.play('restart'); draw('[data-operation]');
    };
    if (focus) root.querySelector(focus)?.focus({preventScroll:true});
  }
  draw();
}

import { button, escape } from '../../shared/ui.js';
import { personalBest } from './round.js';

const workers=['A','B'];
const phases=['Read shared counter','Add one locally','Write to shared counter','Finished'];

export function counterSchedule(locked) {
  const state={value:0,lock:null,workers:{A:{next:0,local:null},B:{next:0,local:null}},log:[]};
  return {
    state,
    canAdvance(id) {
      return workers.includes(id) && state.workers[id].next<3 && (!locked || state.lock===null || state.lock===id);
    },
    advance(id) {
      if (!this.canAdvance(id)) return false;
      const worker=state.workers[id];
      if (worker.next===0) {
        if (locked) state.lock=id;
        worker.local=state.value;
        state.log.push(`${id} reads ${state.value}.`);
      } else if (worker.next===1) {
        worker.local++;
        state.log.push(`${id} computes ${worker.local} locally.`);
      } else {
        state.value=worker.local;
        if (locked) state.lock=null;
        state.log.push(`${id} writes ${worker.local}.`);
      }
      worker.next++;
      return true;
    },
    finished() { return workers.every(id=>state.workers[id].next===3); },
  };
}

const stages=[
  {locked:false,goal:1,title:'Cause a lost update',description:'Interleave the two workers so both steps finish and the shared counter reaches only 1.'},
  {locked:true,goal:2,title:'Protect the update',description:'Finish both workers. Each worker holds the same lock during read, add, and write.'},
];

export function mount(root,ctx,id) {
  let index=0;
  let schedule=counterSchedule(stages[index].locked);
  let complete=false;
  let note='';
  function draw(focus) {
    const stage=stages[index];
    const {value,lock,workers:states,log}=schedule.state;
    root.innerHTML=`<section class="paper stack">
      <div class="game-bar"><span>Schedule <strong>${index+1}/2</strong></span><span>Shared counter <strong>${value}</strong></span>
        <span>Best <strong>${ctx.store.data.activity.javaBests[id]?.score??0}</strong></span></div>
      <div><h2>${complete?'Thread Traffic complete':stage.title}</h2><p>${stage.description}</p>
        <small>One possible schedule · ${stage.locked?(lock?'Lock held by '+lock:'Lock available'):'No lock'}</small></div>
      <div class="model-layout">
        ${workers.map(worker=>`<article class="model-tile stack"><h3>Worker ${worker}</h3>
          <p>${phases[states[worker].next]} · local ${states[worker].local??'—'}</p>
          ${button('Advance '+worker,'secondary',`data-worker="${worker}" ${schedule.canAdvance(worker)?'':'disabled'}`)}</article>`).join('')}
      </div>
      <ol aria-label="Execution trace">${log.map(message=>`<li>${escape(message)}</li>`).join('')}</ol>
      <p role="status">${escape(note||'You choose the ordering of the runnable steps.')}</p>
      <div class="row">${!complete&&schedule.finished()&&value===stage.goal&&index===0?button('Next schedule','primary','data-thread-next'):''}
        ${button(complete?'Play again':'Restart schedule','secondary','data-thread-reset')}</div>
    </section>`;
    for (const control of root.querySelectorAll('[data-worker]')) control.onclick=()=>{
      const worker=control.dataset.worker;
      if (!schedule.advance(worker)) return;
      ctx.recordPlay();
      note=schedule.state.log.at(-1);
      if (schedule.finished()) {
        const success=schedule.state.value===stage.goal;
        if (success) {
          note=index===0?'Both reads happened before either write, so one update was lost.':'The lock serialized both updates. Neither was lost.';
          personalBest(ctx,id,(index+1)*10);
          ctx.save({study:true});
          ctx.play(index===0?'correct':'best');
          complete=index===1;
        } else {
          note='These steps did not lose an update. Restart and read both values before either write.';
          ctx.play('wrong');
        }
      }
      draw(`[data-worker="${worker}"]:not(:disabled), [data-worker]:not(:disabled), [data-thread-next], [data-thread-reset]`);
    };
    const next=root.querySelector('[data-thread-next]');
    if (next) next.onclick=()=>{index=1;schedule=counterSchedule(true);note='';draw('[data-worker]');};
    root.querySelector('[data-thread-reset]').onclick=()=>{
      if (complete) index=0;
      complete=false;
      schedule=counterSchedule(stages[index].locked);
      note='';
      ctx.play('restart');
      draw('[data-worker]');
    };
    if (focus) root.querySelector(focus)?.focus({preventScroll:true});
  }
  draw();
}

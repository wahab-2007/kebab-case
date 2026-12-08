import '../../ioop2/exercises/exercises.css';
import '../../ioop2/ui/style.css';
import { button, escape, meter } from '../../shared/ui.js';
import { mountExercise } from '../../ioop2/exercises/index.js';

export function personalBest(ctx,id,score) {
  const activity=ctx.store.data.activity;
  const previous=activity.javaBests[id]?.score ?? 0;
  if (!score || score<=previous) return false;
  activity.javaBests[id]={score,at:Date.now()};
  return true;
}

export function round(root,ctx,id,question,{timed=true,timer=60,total=12}={}) {
  let score=0;
  let position=0;
  let correct=0;
  let frame=0;
  let deadline=0;
  let mounted;
  let done=false;
  let current;
  let checked=false;
  let timeLeft=timer;
  let mode='untimed';

  function menu() {
    root.innerHTML=`<section class="paper java-quiz stack"><h2>Play a round</h2>
      <p>Best ${ctx.store.data.activity.javaBests[id]?.score??0}</p>
      <div class="row">${button('Start untimed','primary','data-start="untimed"')}
        ${timed?button(`Start ${timer}-second round`,'secondary','data-start="timed"'):''}</div></section>`;
    for (const control of root.querySelectorAll('[data-start]')) control.onclick=()=>start(control.dataset.start);
  }

  function start(selected) {
    cancelAnimationFrame(frame);
    mounted?.destroy();
    mode=selected;
    deadline=selected==='timed'?performance.now()+timer*1000:0;
    score=0; position=0; correct=0; checked=false; done=false; timeLeft=timer;
    ctx.recordPlay();
    ctx.play('start');
    draw();
    if (deadline) frame=requestAnimationFrame(tick);
  }

  function draw() {
    mounted?.destroy();
    checked=false;
    current=question(Math.min(3,Math.floor(position/3)),position);
    root.innerHTML=`<section class="paper stack java-quiz">
      <div class="game-bar"><span>Challenge <strong>${position+1}${Number.isFinite(total)?'/'+total:''}</strong></span>
        <span>Score <strong id="java-game-score">${score}</strong></span><span>Best <strong>${ctx.store.data.activity.javaBests[id]?.score??0}</strong></span></div>
      ${deadline?`<div class="stack">${meter(timeLeft,timer,'Round time remaining')}<small data-clock role="timer">${timeLeft} s</small></div>`:''}
      <div data-question></div>
      <div class="row"><button class="button primary" data-next hidden>${position===total-1?'Finish round':'Next challenge'}</button>
      <button class="button small" data-end>End round</button></div>
    </section>`;
    const next=root.querySelector('[data-next]');
    mounted=mountExercise(root.querySelector('[data-question]'),current,{
      showHint:false,
      onCheck(result) {
        if (checked || done) return;
        checked=true;
        const stats=ctx.store.data.ioop2.stats;
        stats.answers++;
        if (result.correct) {
          stats.correct++;
          correct++;
          score+=10+Math.min(6,Math.floor(position/3)*2);
        }
        root.querySelector('#java-game-score').textContent=score;
        const high=personalBest(ctx,id,score);
        ctx.save({study:true});
        ctx.play(result.correct?(high?'best':'correct'):'wrong');
        next.hidden=false;
        root.querySelector('.q-exercise-actions button').disabled=true;
        next.focus();
      },
    });
    const prompt=root.querySelector('.q-prompt');
    prompt.tabIndex=-1;
    prompt.focus({preventScroll:true});
    next.onclick=()=>{
      position++;
      if (position>=total) finish('Round complete');
      else draw();
    };
    root.querySelector('[data-end]').onclick=()=>finish('Round ended');
  }

  function tick(now) {
    if (done) return;
    const left=Math.max(0,Math.ceil((deadline-now)/1000));
    if (!left) { finish('Time is up'); return; }
    if (left!==timeLeft) {
      timeLeft=left;
      root.querySelector('[data-clock]').textContent=left+' s';
      root.querySelector('progress').value=left;
      if (left<=3) ctx.play('tick');
    }
    frame=requestAnimationFrame(tick);
  }

  function finish(title) {
    if (done) return;
    done=true;
    cancelAnimationFrame(frame);
    mounted?.destroy();
    if (checked||position) ctx.persist();
    ctx.play('over');
    root.innerHTML=`<section class="paper java-quiz stack"><h2>${escape(title)}</h2><p>Score ${score} · ${correct} correct · Best ${ctx.store.data.activity.javaBests[id]?.score??0}</p>
      <div class="row">${button('Play again','primary','data-repeat')}${button('Choose mode','secondary','data-menu')}</div></section>`;
    root.querySelector('[data-repeat]').onclick=()=>{ctx.play('restart');start(mode);};
    root.querySelector('[data-menu]').onclick=menu;
    root.querySelector('[data-repeat]').focus();
  }

  ctx.cleanup(()=>{done=true;cancelAnimationFrame(frame);mounted?.destroy();});
  menu();
}

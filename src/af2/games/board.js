import { seed } from '../math/logic.js';
import { best, touch } from '../state.js';
import { button, escape, meter } from '../ui.js';

export function board(root,ctx,id,create,{ duration = 45, label = 'Round', timed = false } = {}) {
  let number=1;
  let score=0;
  let streak=0;
  let peak=0;
  let attempts=0;
  let solved=0;
  let frame=0;
  let running=false;
  let start=0;
  let answered=false;
  let active=false;
  let random=seed(Date.now()+':'+id);
  let disposeRound=()=>{};

  function setup() {
    if (!ctx.current()) return;
    root.innerHTML=`<section class="paper game-stage stack puzzle-stage">
      <div class="game-bar"><span>${label} <b id="board-level"></b></span><span>Score <b id="board-score">0</b></span><span>Best <b id="board-best">${ctx.store.data.bests[id]?.score??0}</b></span></div>
      <div class="row board-options">
        <label><input type="checkbox" id="board-timed" ${timed?'checked':''}> Timed round</label>
        <small id="board-clock" role="timer"></small>${button('Restart','small','id="board-restart"')}
      </div>
      <div id="board-timer">${meter(1,1,'Round time')}</div>
      <div id="board-canvas" class="stack"></div>
      <div id="board-feedback" aria-live="polite" hidden></div>
      <div class="row">${button('Next round','primary','id="board-next" hidden')}</div>
    </section>`;
    const control=root.querySelector('#board-timed');
    control.onchange=()=>{timed=control.checked; start=performance.now(); tick(start);};
    root.querySelector('#board-restart').onclick=()=>{
      ctx.play('restart');
      persist();
      number=1;score=0;streak=0;peak=0;attempts=0;solved=0;random=seed(Date.now()+':'+id);
      setup();
    };
    root.querySelector('#board-next').onclick=()=>{number++; draw(); root.querySelector('#board-canvas h2')?.focus();};
    draw();
  }

  function draw() {
    disposeRound();
    disposeRound=()=>{};
    const area=root.querySelector('#board-canvas');
    area.replaceChildren();
    const feedback=root.querySelector('#board-feedback');
    feedback.hidden=true;
    root.querySelector('#board-next').hidden=true;
    root.querySelector('#board-level').textContent=number;
    root.querySelector('#board-score').textContent=score;
    active=true;
    answered=false;
    const signal={
      number,random,
      pick:(min,max)=>min+Math.floor(random()*(max-min+1)),
      note: message=>say(message,'hint'),
      answer(correct,message) {
        if (!active || answered) return false;
        attempts++;
        ctx.store.data.stats.total++;
        if (correct) {
          solved++;
          const wasFast=performance.now()-start<6000;
          score+=10+(timed&&wasFast?3:0);
          streak++;
          peak=Math.max(peak,streak);
          ctx.store.data.stats.correct++;
          answered=true;
          running=false;
          if (streak%5===0) ctx.play('level'); else ctx.play('correct');
          root.querySelector('#board-next').hidden=false;
          root.querySelector('#board-next').focus();
          root.querySelector('#board-score').textContent=score;
          persist();
          root.querySelector('#board-best').textContent=ctx.store.data.bests[id]?.score??0;
        } else { streak=0; ctx.play('wrong'); }
        say(message,correct?'correct':'error');
        return correct;
      },
      cleanup:callback=>{disposeRound=callback;},
    };
    create(area,signal);
    start=performance.now();
    tick(start);
  }

  function say(text,kind) {
    const feedback=root.querySelector('#board-feedback');
    feedback.hidden=false;
    feedback.innerHTML=`<p class="feedback ${kind}">${escape(text)}</p>`;
  }

  function tick(now) {
    cancelAnimationFrame(frame);
    const time=root.querySelector('#board-clock');
    const meterBar=root.querySelector('#board-timer');
    meterBar.hidden=!timed;
    time.hidden=!timed;
    running=timed&&!answered;
    if (timed) {
      const limit=Math.max(17,duration-(number-1)*2);
      const left=Math.max(0,limit-(now-start)/1000);
      time.textContent=Math.ceil(left)+' s';
      meterBar.querySelector('progress').value=left/limit;
      if (left===0 && !answered) {
        running=false;
        answered=true;
        streak=0;
        say('Time is up. Continue for a fresh puzzle.','hint');
        ctx.play('over');
        root.querySelector('#board-next').hidden=false;
      }
      if (running) frame=requestAnimationFrame(tick);
    }
  }

  function persist() {
    if (!attempts) return;
    touch(ctx.store.data);
    best(ctx.store.data,id,{ score,attempted:attempts,correct:solved,combo:peak });
    ctx.save();
  }

  ctx.cleanup(()=>{ active=false; running=false; cancelAnimationFrame(frame); disposeRound(); persist(); });
  setup();
}

export function prompt(title,description = '') {
  return `<div><h2 tabindex="-1">${escape(title)}</h2>${description?`<p>${escape(description)}</p>`:''}</div>`;
}

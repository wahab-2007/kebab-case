import { defaultOperators, evaluate, levelFor, logicGenerator, seed, timeFor } from '../math/logic.js';
import { best, today, touch } from '../state.js';
import { button, escape, meter } from '../ui.js';
import { timing } from './timing.js';

const modes = ['survival','zen','blitz','daily','custom'];
const labels = { survival:'Survival',zen:'Zen',blitz:'Blitz',daily:'Daily',custom:'Custom' };
const descriptions = {
  survival:'A wrong answer or an expired clock ends your run.',
  zen:'Unlimited time. Pause on a mistake and work through the formula.',
  blitz:'Score as much as you can in 60 seconds. Mistakes break the combo.',
  daily:'The same formulas for everyone today. One mistake ends the run.',
  custom:'Choose your starting level, response window, and connectives.',
};
export function mount(root,ctx) {
  let mode = modes.includes(ctx.parts[1]) ? ctx.parts[1] : 'survival';
  let raf = 0;
  let active = false;
  let settings;
  let generator;
  let next;
  let game = {};
  let bestKey;
  let awaiting = false;
  let questionStarted;
  let seconds;
  let clock;
  let lastCount;

  function menu() {
    active = false;
    cancelAnimationFrame(raf);
    root.innerHTML = `<section class="paper game-stage stack"><div class="row tabs" aria-label="Logic modes">
      ${modes.map(id=>button(labels[id],'small',`data-mode="${id}" aria-pressed="${id===mode}"`)).join('')}</div>
      <div><h2>${labels[mode]} mode</h2><p>${descriptions[mode]}</p></div>
      <div class="form-grid custom-menu" ${mode==='custom'?'':'hidden'}>
        <label class="field">Starting level<input id="logic-level" type="number" value="2" min="1" max="12"></label>
        <label class="field">Seconds per question<input id="logic-seconds" type="number" value="8" min="3" max="60"></label>
        <fieldset><legend>Connectives</legend><div class="row">${defaultOperators.map((op,i)=>`<label><input type="checkbox" value="${op}" checked> ${['¬','∧','∨','→','↔'][i]}</label>`).join('')}</div></fieldset>
      </div><p>Choose True or False. On a keyboard, use <kbd>T</kbd> or <kbd>F</kbd>.</p>
      <div class="row">${button('Start round','primary','id="logic-start"')}<small>Best ${ctx.store.data.bests[recordKey()]?.score ?? 0}</small></div><p id="logic-status" role="status"></p></section>`;
    for (const control of root.querySelectorAll('[data-mode]')) control.onclick=()=>{ mode=control.dataset.mode; menu(); root.querySelector('[aria-pressed=true]').focus(); };
    root.querySelector('#logic-start').onclick=()=>{
      if (mode==='custom') {
        const ops=[...root.querySelectorAll('.custom-menu input[type=checkbox]:checked')].map(item=>item.value);
        if (!ops.length) { root.querySelector('#logic-status').textContent='Choose at least one connective.'; return; }
        settings={ start:Math.max(1,Math.min(12,+root.querySelector('#logic-level').value||1)),
          seconds:Math.max(3,Math.min(60,+root.querySelector('#logic-seconds').value||8)),ops };
      } else settings={ start:1 };
      start();
    };
  }

  function recordKey() { return 'logic-'+mode+(mode==='daily'?'-'+today():''); }

  function start() {
    cancelAnimationFrame(raf);
    const now=performance.now();
    bestKey=recordKey();
    generator = logicGenerator(mode==='daily'?seed(bestKey):Math.random,settings.ops);
    game={score:0,combo:0,highest:settings.start,attempted:0,correct:0,peak:0,start:now};
    active=true;
    awaiting=false;
    lastCount=-1;
    clock=timing(mode,now,mode==='blitz'?60:settings.seconds??10);
    next=generator(settings.start);
    root.innerHTML = `<section class="paper logic-stage game-stage stack">
      <div class="game-bar"><span>${labels[mode]}</span><div class="row"><span>Score <b id="game-score">0</b></span><span>Combo <b id="game-combo">0</b></span><span>Level <b id="game-level">1</b></span></div></div>
      <div id="logic-timer" ${mode==='zen'?'hidden':''}>${meter(1,1,'Time remaining')} <small id="game-clock"></small></div>
      <div class="logic-prompt"><div id="logic-values" class="row"></div><h2 id="logic-formula" class="math" tabindex="-1"></h2></div>
      <div class="logic-actions">${button('TRUE','true','data-value="true" data-quiet')}${button('FALSE','false','data-value="false" data-quiet')}</div>
      <div id="logic-feedback" aria-live="polite" hidden></div><div class="row">${button('End run','small','id="logic-end"')}</div>
    </section>`;
    for (const control of root.querySelectorAll('[data-value]')) control.onclick=()=>answer(control.dataset.value==='true');
    root.querySelector('#logic-end').onclick=()=>finish('Run ended',null);
    ctx.play('start');
    draw(now);
    root.querySelector('#logic-formula').focus();
    frame(now);
  }

  function draw(now) {
    const level=settings.start+levelFor(game.peak)-1;
    game.highest=Math.max(game.highest,level);
    game.current=next.level===level?next:generator(level);
    next=generator(level);
    seconds=mode==='blitz'?60:settings.seconds??timeFor(level);
    questionStarted=now;
    clock.round(now,seconds);
    root.querySelector('#game-score').textContent=game.score;
    root.querySelector('#game-combo').textContent=game.combo;
    root.querySelector('#game-level').textContent=level;
    root.querySelector('#logic-formula').textContent=game.current.expression;
    const assigned=Object.entries(game.current.assignment);
    root.querySelector('#logic-values').innerHTML=assigned.length?assigned.map(([key,value])=>`<span class="math value-chip">${key} = ${value?'T':'F'}</span>`).join(''):'<span class="muted">Constant formula</span>';
    root.querySelector('#logic-feedback').hidden=true;
    for (const control of root.querySelectorAll('[data-value]')) control.disabled=false;
    awaiting=false;
  }

  function frame(now) {
    if (!active) return;
    if (mode!=='zen') {
      const result=clock.reading(now);
      if (result.expired) {
        if (mode!=='blitz') game.attempted++;
        finish(mode==='blitz'?'Time is up':'Out of time',game.current);
        return;
      }
      const limit=seconds*1000;
      const time=root.querySelector('#game-clock');
      root.querySelector('#logic-timer progress').value=Math.min(1,result.remaining/limit);
      const count=Math.ceil(result.remaining/1000);
      if (count!==lastCount) {
        time.textContent=count+' s';
        if (count<=3) ctx.play('tick');
        lastCount=count;
      }
    }
    raf=requestAnimationFrame(frame);
  }

  function answer(value) {
    if (!active || awaiting) return;
    const now=performance.now();
    if (clock.reading(now).expired) return;
    game.attempted++;
    const data=ctx.store.data;
    data.stats.total++;
    if (value===game.current.answer) {
      game.correct++;
      data.stats.correct++;
      game.combo++;
      game.peak=Math.max(game.peak,game.combo);
      game.score+=10+Math.min(8,Math.floor(game.combo/3))+(mode!=='zen'&&now-questionStarted<1700?3:0);
      ctx.play(game.combo%5===0?'level':'correct');
      draw(now);
    } else {
      game.combo=0;
      if (mode==='zen') {
        awaiting=true;
        for (const control of root.querySelectorAll('[data-value]')) control.disabled=true;
        const feedback=root.querySelector('#logic-feedback');
        feedback.hidden=false;
        feedback.innerHTML=`<div class="feedback hint">${explain(game.current)}</div>${button('Next formula','secondary','id="logic-next"')}`;
        root.querySelector('#logic-next').onclick=()=>{ draw(performance.now()); root.querySelector('#logic-formula').focus(); };
        root.querySelector('#logic-next').focus();
        ctx.play('wrong');
      } else if (mode==='blitz') { ctx.play('wrong'); draw(now); }
      else finish('Run complete',game.current);
    }
  }

  function explain(problem) {
    const steps=[];
    evaluate(problem.ast,problem.assignment,steps);
    return `<p class="math"><strong>${escape(problem.expression)} → ${problem.answer?'True':'False'}</strong></p>
      ${steps.length?`<ol>${steps.map(step=>`<li class="math">${escape(step.expression)} gives ${step.answer?'T':'F'}</li>`).join('')}</ol>`:'<p>Read the constant or assigned value directly.</p>'}`;
  }

  function persist() {
    if (!game.attempted) return false;
    touch(ctx.store.data);
    const improved=best(ctx.store.data,bestKey,{score:game.score,attempted:game.attempted,correct:game.correct,combo:game.peak});
    ctx.save();
    return improved;
  }

  function finish(title,problem) {
    if (!active) return;
    active=false;
    cancelAnimationFrame(raf);
    const record=persist();
    ctx.play(record?'best':'over');
    root.innerHTML = `<section class="paper game-stage stack"><h2 tabindex="-1">${title}</h2>
      ${record?'<div class="feedback">New personal best</div>':''}
      <div class="game-result"><span>Score <b>${game.score}</b></span><span>Best <b>${ctx.store.data.bests[bestKey]?.score??0}</b></span>
      <span>Level <b>${game.highest}</b></span><span>Accuracy <b>${game.attempted?Math.round(game.correct/game.attempted*100)+'%':'—'}</b></span>
      <span>Time <b>${Math.floor((performance.now()-game.start)/1000)} s</b></span></div>
      ${problem?`<div class="feedback hint">${explain(problem)}</div>`:''}
      <div class="row">${button('Play again','primary','id="logic-restart"')}${button('Change mode','secondary','id="logic-menu"')}</div></section>`;
    root.querySelector('#logic-restart').onclick=start;
    root.querySelector('#logic-menu').onclick=menu;
    root.querySelector('#logic-restart').focus();
  }

  function onKey(event) {
    if (!active || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const key=event.key.toLowerCase();
    if (['t','f','arrowleft','arrowright'].includes(key)) {
      event.preventDefault();
      answer(key==='t'||key==='arrowleft');
    }
  }
  window.addEventListener('keydown',onKey);
  ctx.cleanup(()=>{
    if (active) persist();
    active=false;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown',onKey);
  });
  menu();
}

import { button, escape } from '../../shared/ui.js';
import { appendJava } from '../exercises/code.js';

export function traceFrames(steps) {
  let previous={};
  let output='';
  return steps.map(step=>{
    output+=step.print??'';
    const changed=Object.keys(step.state).filter(key=>step.state[key]!==previous[key]);
    previous=step.state;
    return {...step,output,changed};
  });
}

export function mountTrace(root,source,trace) {
  const { walkthrough=false,snapshots=false }=trace;
  const frames=traceFrames(trace.steps);
  let index=0;
  let timer;
  root.innerHTML=`<details class="card execution-trace">
    <summary>${walkthrough?'Guided walkthrough':'Execution visualiser'}</summary>
    <div class="stack">
      <p class="muted">${walkthrough?'Work through the reasoning in the scenario.':snapshots?'Watch the lines Java reached. Each snapshot shows local values just before the highlighted line runs.':'Step through a precomputed execution of this snippet.'}</p>
      <div class="${source?'trace-layout':'stack'}">${source?'<pre class="trace-code" data-trace-code tabindex="0" aria-label="Java trace code"></pre>':''}
        <div class="stack trace-state" data-trace-state aria-live="polite"></div></div>
      <div class="row">
        ${button('Previous step','small','data-step-prev')}
        ${button('Next step','small','data-step-next')}
        ${button('Play execution','small','data-step-play')}
        ${button('Pause','small','data-step-pause')}
        ${button('Restart execution','small','data-step-reset')}
      </div>
      <details class="card"><summary>Show complete explanation</summary>
        <div><ol>${frames.map(frame=>`<li>${frame.line?`Line ${frame.line} · `:''}${escape(frame.why)}</li>`).join('')}</ol></div>
      </details>
    </div></details>`;
  const code=root.querySelector('[data-trace-code]');
  const state=root.querySelector('[data-trace-state]');
  const previous=root.querySelector('[data-step-prev]');
  const next=root.querySelector('[data-step-next]');
  const play=root.querySelector('[data-step-play]');
  const pause=root.querySelector('[data-step-pause]');
  const lines=(source?source.split('\n'):[]).map((source,i)=>{
    const line=document.createElement('code');
    line.className='trace-line';
    const number=document.createElement('span');
    number.className='trace-number';
    number.setAttribute('aria-hidden','true');
    number.textContent=i+1;
    line.append(number);
    const syntax=document.createElement('span');
    appendJava(syntax,source||' ');
    line.append(syntax);
    code.append(line);
    return line;
  });

  function draw() {
    const frame=frames[index];
    for (const [i,line] of lines.entries()) {
      if (i+1===frame.line) line.setAttribute('aria-current','step');
      else line.removeAttribute('aria-current');
    }
    state.innerHTML=`<small>Step ${index+1} of ${frames.length}${frame.line?` · Line ${frame.line}`:walkthrough?'':' · Complete'}</small><p>${escape(frame.why)}</p>
      ${walkthrough?'':`<div><h3>Values and references</h3><dl>${Object.entries(frame.state).map(([key,value])=>`<div><dt><code>${escape(key)}</code></dt>
      <dd><code>${escape(value)}</code>${frame.changed.includes(key)?' <small>changed</small>':''}</dd></div>`).join('')||'<div>No local values yet.</div>'}</dl></div>`}
      ${frame.stack?`<div><h3>Call stack</h3><p>${frame.stack.map(escape).join(' → ')}</p></div>`:''}
      ${walkthrough?'':`<div><h3>Console</h3><pre class="q-code">${escape(frame.output||'(nothing printed yet)')}</pre></div>`}
      ${frame.error?`<p class="feedback error">${escape(frame.error)}</p>`:''}`;
    previous.disabled=index===0;
    next.disabled=index===frames.length-1;
    play.disabled=Boolean(timer)||next.disabled;
    pause.disabled=!timer;
    const activeLine=lines[frame.line-1];
    if (activeLine&&(activeLine.offsetTop<code.scrollTop || activeLine.offsetTop+activeLine.offsetHeight>code.scrollTop+code.clientHeight)) {
      code.scrollTop=Math.max(0,activeLine.offsetTop-code.clientHeight/2);
    }
  }

  function dispose() {
    clearInterval(timer);
    timer=undefined;
  }

  function move(step) {
    index=Math.max(0,Math.min(frames.length-1,step));
    if (index===frames.length-1) dispose();
    draw();
  }

  previous.onclick=()=>{dispose();move(index-1);};
  next.onclick=()=>{dispose();move(index+1);};
  play.onclick=()=>{timer=setInterval(()=>move(index+1),1250);draw();};
  pause.onclick=()=>{dispose();draw();};
  root.querySelector('[data-step-reset]').onclick=()=>{dispose();move(0);};
  root.querySelector('details').addEventListener('toggle',event=>{
    if (!event.target.open) {dispose();draw();}
  });
  draw();
  return dispose;
}

import { button, escape, header } from '../../shared/ui.js';
import { weeks } from '../curriculum/weeks.js';
import { modes } from './plan.js';

export function menuMarkup(bank,active,bookmarks,weakness,topics) {
  return `${header('Exam Cram')}<section class="paper stack cram-hub">
    <p>${bank.length} Java questions spanning all nine teaching weeks.</p>
    <p class="muted">Use number keys to choose an answer and <kbd>Enter</kbd> to submit or continue.</p>
    <div class="row">${active?button(active.complete?'Review last session':'Resume session','primary','data-cram-resume'):''}
      ${button('Search cheat sheet','secondary','data-cram-sheet')}</div>
    ${bookmarks.length?`<details class="card"><summary>Bookmarked questions · ${bookmarks.length}</summary>
      <ul>${bookmarks.map(question=>`<li>${button(question.prompt,'small',`data-cram-saved="${escape(question.id)}"`)}</li>`).join('')}</ul>
      ${button('Practice all bookmarks','secondary','data-cram-bookmarks')}</details>`:''}
    <form class="stack" data-cram-setup>
      <label class="field" for="cram-mode">Study mode</label>
      <select id="cram-mode" name="mode">${Object.entries(modes).map(([id,mode])=>`<option value="${id}">${mode.title}</option>`).join('')}</select>
      <p class="muted" data-cram-mode-detail></p>
      <p data-cram-weakness hidden>${escape(weakness)}</p>
      <div class="cram-fields">
        <div class="stack"><label class="field" for="cram-week">Teaching week</label>
          <select name="week" id="cram-week"><option value="">All weeks</option>${weeks.map(({week,topic})=>`<option value="${week}">Week ${week} · ${escape(topic)}</option>`).join('')}</select></div>
        <div class="stack"><label class="field" for="cram-topic">Specific topic</label>
          <select name="topic" id="cram-topic"><option value="">Any topic</option>${topics.map(({id,week,title})=>
            `<option value="${escape(id)}" data-week="${week}">Week ${week} · ${escape(title)}</option>`).join('')}</select></div>
        <div class="stack" data-cram-count><label class="field" for="cram-count">Question count</label>
          <input type="number" name="count" id="cram-count" min="1" max="100" step="1" value="20"></div>
        <div class="stack" data-cram-duration hidden><label class="field" for="cram-duration">Timer</label>
          <select name="seconds" id="cram-duration"><option value="0">Untimed</option>
          <option value="600">10 minutes</option><option value="1200">20 minutes</option>
          <option value="1800">30 minutes</option><option value="2700">45 minutes</option></select></div>
      </div>
      <div class="row"><button class="button primary" type="submit">Start cram session</button>
      <small role="status" data-cram-menu-status></small></div>
    </form></section>`;
}

export function bindCramMenu(root,{start,resume,bookmarks}) {
  const form=root.querySelector('[data-cram-setup]');
  function update() {
    const mode=form.elements.mode.value;
    root.querySelector('[data-cram-mode-detail]').textContent=modes[mode].description;
    root.querySelector('[data-cram-weakness]').hidden=mode!=='weak';
    root.querySelector('[data-cram-count]').hidden=mode==='learn';
    root.querySelector('[data-cram-duration]').hidden=mode!=='mock';
    form.elements.count.disabled=mode==='learn';
    form.elements.seconds.disabled=mode!=='mock';
  }
  function updateTopics() {
    const { week,topic }=form.elements;
    for (const option of [...topic.options].slice(1)) {
      option.hidden=Boolean(week.value&&week.value!==option.dataset.week);
      option.disabled=option.hidden;
    }
    if (topic.selectedOptions[0]?.disabled) topic.value='';
  }
  form.elements.mode.onchange=update;
  form.elements.week.onchange=updateTopics;
  form.onsubmit=event=>{
    event.preventDefault();
    const mode=form.elements.mode.value;
    const started=start({mode,week:Number(form.elements.week.value),related:form.elements.topic.value,count:mode==='learn'?0:Number(form.elements.count.value),
      seconds:mode==='mock'?Number(form.elements.seconds.value):0});
    if (!started) root.querySelector('[data-cram-menu-status]').textContent='There are no questions for this selection.';
  };
  const resumeButton=root.querySelector('[data-cram-resume]');
  if (resumeButton) resumeButton.onclick=resume;
  for (const control of root.querySelectorAll('[data-cram-saved], [data-cram-bookmarks]')) {
    control.onclick=()=>start({mode:'learn',only:control.dataset.cramSaved?[control.dataset.cramSaved]:bookmarks});
  }
  update();
}

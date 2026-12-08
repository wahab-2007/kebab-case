import { defaultSettings, maxSaveSize, readImport } from './store.js';
import { button, download, header } from './ui.js';
import { courseLabels } from './progress.js';
import { themeGroups } from './theme-presets.js';

const fontSizes=[['standard','Standard'],['large','Large'],['larger','Larger']];
const shortcuts=[['Alt + 1','Home'],['Alt + 2','IOOP2'],['Alt + 3','AF2'],['Alt + 4','Arcade'],['Alt + 5','Revision'],['Alt + 6','Collection'],['Alt + 7','Settings']];

export function show(ctx) {
  const settings=ctx.store.data.settings;
  const options=(key,choices)=>choices.map(([value,name])=>
    `<option value="${value}" ${settings[key]===value?'selected':''}>${name}</option>`).join('');
  const select=(key,label,markup)=>`<div class="field"><label for="setting-${key}">${label}</label>
    <select id="setting-${key}" name="${key}">${markup}</select></div>`;
  const themes=[...themeGroups].map(([group,choices])=>
    `<optgroup label="${group}">${options('theme',choices)}</optgroup>`).join('');
  const check=(key,label,id='')=>`<label class="row"><input type="checkbox" name="${key}" ${id?'id="'+id+'"':''} ${settings[key]?'checked':''}> ${label}</label>`;
  const slider=(key,label)=>`<div class="field">
    <div class="range-heading"><label for="volume-${key}">${label}</label><output for="volume-${key}">${Math.round(settings[key]*100)}%</output></div>
    <input id="volume-${key}" type="range" name="${key}" min="0" max="1" step=".01" value="${settings[key]}"></div>`;

  ctx.root.innerHTML=`${header('Settings')}<div class="layout-two">
    <div class="stack">
      <section class="paper stack" aria-label="Sound"><h2>Sound</h2>${check('mute','Mute all sounds','mute-sounds')}
        ${slider('ui','Interface volume')}${slider('game','Gameplay volume')}</section>
      <section class="paper stack" aria-label="Display"><h2>Appearance</h2>
        <div class="form-grid">${select('theme','Theme',themes)}${select('font','Text size',options('font',fontSizes))}
        ${select('code','Editor text size',options('code',fontSizes))}${select('math','Maths size',options('math',fontSizes))}
        ${select('animation','Animations',options('animation',[['subtle','Subtle'],['off','Off']]))}</div>
        ${check('motion','Reduce motion')}${check('shortcuts','Keyboard navigation shortcuts')}
        <details class="card"><summary>Keyboard shortcuts</summary><div><dl class="shortcut-list">${shortcuts.map(([key,section])=>`<div><dt><kbd>${key}</kbd></dt><dd>${section}</dd></div>`).join('')}</dl></div></details>
      </section>
    </div>
    <section class="paper stack" aria-label="Saved study data"><h2>Saved study data</h2>
      <p>Progress stays on this device. Import a kebab-case backup or a single-course save from Java Orbit or all fine.</p>
      <div class="row">${button('Export save','secondary','data-export')}${button('Import save','secondary','data-import')}</div>
      <input type="file" accept=".json,application/json" id="save-file" hidden>
      <div role="status" id="save-status"></div>
      <details class="card"><summary>Reset progress</summary><div class="stack"><div class="row">
        ${button('Reset IOOP2','danger','data-reset="ioop2"')}${button('Reset AF2','danger','data-reset="af2"')}
        ${button('Reset everything','danger','data-reset="all"')}</div></div></details>
      <div><button class="button small" data-display-defaults>Restore display defaults</button></div>
    </section></div>
    <dialog class="paper" id="confirm-save" aria-labelledby="confirm-title"><form method="dialog" class="stack">
      <h2 id="confirm-title"></h2><p id="confirm-copy"></p><div class="row"><button class="button" value="cancel">Cancel</button>
      <button class="button danger" value="confirm">Confirm</button></div></form></dialog>`;

  const dialog=ctx.root.querySelector('dialog');
  const file=ctx.root.querySelector('#save-file');
  const feedback=ctx.root.querySelector('#save-status');
  function confirm(title,body,perform) {
    dialog.querySelector('h2').textContent=title;
    dialog.querySelector('p').textContent=body;
    dialog.returnValue='';
    dialog.onclose=()=>{ if (dialog.returnValue==='confirm' && ctx.current()) perform(); };
    dialog.showModal();
  }

  for (const input of ctx.root.querySelectorAll('select[name],input[name]')) {
    input.oninput=()=>{
      settings[input.name]=input.type==='checkbox'?input.checked:input.type==='range'?Number(input.value):input.value;
      const output=input.closest('.field')?.querySelector('output');
      if (output) output.textContent=Math.round(settings[input.name]*100)+'%';
      ctx.apply();
      ctx.persist();
    };
  }
  ctx.root.querySelector('[data-export]').onclick=()=>download('kebab-case-save.json',JSON.stringify(ctx.store.data,null,2),'application/json');
  ctx.root.querySelector('[data-import]').onclick=()=>file.click();
  file.onchange=async()=>{
    try {
      const selected=file.files[0];
      if (!selected) return;
      if (selected.size>maxSaveSize) throw new Error('Choose a save under 4.5 MB.');
      const imported=readImport(await selected.text());
      if (!ctx.current()) return;
      const course=courseLabels[imported.kind];
      const title=course?`Replace ${course} progress?`:'Replace this study save?';
      const body=course?`This imports your ${course} progress into this browser. Your other course and shared preferences stay as they are.`:
        'This replaces both courses and all settings in this browser.';
      confirm(title,body,()=>{
        ctx.store.replace(imported);
        ctx.save();
        ctx.apply();
        ctx.announce('Study save imported.');
        ctx.go('settings');
      });
    } catch (error) { if (ctx.current()) feedback.textContent=error.message; }
    finally { file.value=''; }
  };
  for (const control of ctx.root.querySelectorAll('[data-reset]')) {
    control.onclick=()=>{
      const scope=control.dataset.reset;
      const course=courseLabels[scope];
      confirm(course?`Reset ${course} progress?`:'Reset all study data?',
        course?`This clears ${course} lessons, assessments, and personal bests from this browser.`:'This clears both courses, preferences and scores from this browser.',
        ()=>{
          ctx.store.reset(scope);
          ctx.apply();
          ctx.announce('Study data reset.');
          ctx.go('settings');
        });
    };
  }
  ctx.root.querySelector('[data-display-defaults]').onclick=()=>{
    const defaults=defaultSettings();
    for (const key of ['theme','font','code','math','animation','motion','shortcuts']) settings[key]=defaults[key];
    ctx.apply();
    ctx.persist();
    ctx.go('settings');
  };
}

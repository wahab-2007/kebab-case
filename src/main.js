import '@fontsource-variable/atkinson-hyperlegible-next';
import './shared/themes.css';
import './shared/components.css';
import './shared/shell.css';
import './shared/home.css';
import './shared/study.css';
import { makeAudio } from './shared/audio.js';
import { applyOrbitPalette } from './shared/theme-presets.js';
import { createStore, award, touchStudy, totalXp } from './shared/store.js';
import { icon } from './shared/ui.js';
import { nextLevel } from './shared/progress.js';
import { show as showHome } from './shared/home.js';

const nav = [['home','Home'],['ioop2','IOOP2'],['af2','AF2'],['arcade','Arcade'],['revision','Revision'],['collection','Collection'],['settings','Settings']];
const courseNav = {
  ioop2:[['','Learn'],['cram','Exam Cram'],['revision','Practice'],['lab','Java Lab'],['exam','Assessments'],['library','Reference'],['glossary','Glossary']],
  af2:[['','Learn'],['practice','Practice'],['lab','Maths Lab'],['exam','Assessments'],['reference','Reference']],
};
const views = import.meta.glob(['./ioop2/main.js','./af2/main.js','./arcade/main.js','./shared/{revision,settings,collection}.js']);
const viewPaths = {
  ioop2:'./ioop2/main.js',af2:'./af2/main.js',arcade:'./arcade/main.js',
  revision:'./shared/revision.js',settings:'./shared/settings.js',collection:'./shared/collection.js',
};
let storage;
try { storage=globalThis.localStorage; } catch { /* The session can continue in memory. */ }
const store=createStore(storage);
const audio=makeAudio(()=>store.data.settings);
const app=document.querySelector('#app');

app.innerHTML=`<a class="skip" href="#study-content">Skip to content</a>
  <header class="site-header"><div class="header-inner">
    <a class="brand" href="#home"><span class="brand-mark" aria-hidden="true">${icon('star',19)}</span>kebab-case</a>
    <nav class="global-nav" aria-label="Main navigation">${nav.map(([id,label])=>`<a href="#${id}" data-nav="${id}">${label}</a>`).join('')}</nav>
    <button class="icon-button" id="sound-toggle" type="button" data-quiet></button>
  </div></header>
  <main id="study-content" tabindex="-1"></main>
  <div id="toast" role="status" aria-live="polite"></div>`;

const root=app.querySelector('main');
const muteButton=app.querySelector('#sound-toggle');
const toast=app.querySelector('#toast');
let renderVersion=0;
let cleanup=[];
let activePath='home';
let toastTimer;
let storageWarning=false;
let activeAt=0;
let studyTick=Date.now();

const routePattern=/^[a-z0-9-]+(?:\/[a-z0-9-]+){0,3}$/;
const path=()=>location.hash.slice(1);

function apply() {
  const settings=store.data.settings;
  Object.assign(document.documentElement.dataset,{
    theme:settings.theme,font:settings.font,code:settings.code,math:settings.math,
    animation:settings.animation,motion:settings.motion?'reduced':'full',
  });
  applyOrbitPalette(document.documentElement,settings.theme);
  document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue('--page').trim();
  muteButton.innerHTML=icon(settings.mute?'mute':'volume',19);
  muteButton.setAttribute('aria-label',settings.mute?'Unmute sound':'Mute sound');
  muteButton.setAttribute('aria-pressed',String(settings.mute));
  const field=root.querySelector('#mute-sounds');
  if (field) field.checked=settings.mute;
  audio.update();
}

function announce(message) {
  clearTimeout(toastTimer);
  toast.textContent=message;
  toast.classList.add('visible');
  toastTimer=setTimeout(()=>toast.classList.remove('visible'),2800);
}

function persist() {
  if (!store.save() && !storageWarning) {
    storageWarning=true;
    announce('Browser storage is unavailable. Export your progress before closing this page.');
  }
}

let lastLevel=nextLevel(totalXp(store.data).total);
function save({study=false}={}) {
  if (study) {
    touchStudy(store.data);
    activeAt=Date.now();
  }
  const stickers=store.data.af2.stickers.length;
  const earned=award(store.data);
  const level=nextLevel(totalXp(store.data).total);
  if (earned || store.data.af2.stickers.length>stickers) audio.play('sticker');
  else if (level>lastLevel) audio.play('level');
  lastLevel=level;
  persist();
}

function navigate(target) {
  if (!routePattern.test(target)) return;
  if (path()===target) void open();
  else location.hash=target;
}

function track(target) {
  activePath=target;
  const [view,section]=target.split('/');
  const activity=store.data.activity;
  if (view==='ioop2' || view==='af2') {
    if (section==='lesson' || section==='continuous' || (section==='learn' && target.split('/').length===4)) activity.courses[view]=target;
    activity.last=target;
  } else if (view==='arcade' && section) activity.last=target;
  persist();
}

function updateNavigation(page, section) {
  for (const anchor of app.querySelectorAll('[data-nav]')) {
    if (anchor.dataset.nav===page) anchor.setAttribute('aria-current','page');
    else anchor.removeAttribute('aria-current');
  }
  const local=root.querySelector('.course-nav');
  if (!local) return;
  const tab=['lesson','continuous'].includes(section) || (page==='af2' && section==='learn')?'':['boss','formative'].includes(section)?'exam':section??'';
  for (const anchor of local.querySelectorAll('[data-tab]')) {
    if (anchor.dataset.tab===tab) anchor.setAttribute('aria-current','page');
    else anchor.removeAttribute('aria-current');
  }
}

async function open() {
  if (path()==='study-content') { root.focus(); return; }
  const stamp=++renderVersion;
  for (const dispose of cleanup.splice(0)) dispose();
  let [page,...parts]=(routePattern.test(path())?path():'home').split('/');
  if (!nav.some(([id])=>id===page)) { page='home'; parts=[]; }
  root.replaceChildren();
  root.setAttribute('aria-busy','true');
  if (Object.hasOwn(courseNav,page)) {
    const courses=document.createElement('nav');
    courses.className='course-nav';
    courses.setAttribute('aria-label',page.toUpperCase()+' tools');
    courses.innerHTML=courseNav[page].map(([id,label])=>`<a href="#${page}${id?'/'+id:''}" data-tab="${id}">${label}</a>`).join('');
    root.append(courses);
  }
  const view=document.createElement('div');
  view.className=`study-view ${page}`;
  root.append(view);
  updateNavigation(page,parts[0]);
  track([page,...parts].join('/'));
  try {
    const load=views[viewPaths[page]];
    const show=page==='home'?showHome:(await load?.())?.show;
    if (stamp!==renderVersion) return;
    const current=()=>stamp===renderVersion;
    const context={
      root:view, store, page, parts, go:navigate, save, persist, apply, announce,
      play:audio.play, current,
      cleanup(callback) { if (current()) cleanup.push(callback); else callback(); },
      remember(target) {
        if (!current() || !routePattern.test(target)) return;
        if (path()!==target) history.replaceState(null,'','#'+target);
        track(target);
        updateNavigation(page,target.split('/')[1]);
      },
      markStudy() { activeAt=Date.now(); },
    };
    if (!show) throw new Error('Missing study view');
    await show(context);
    if (!current()) return;
    root.removeAttribute('aria-busy');
    const heading=view.querySelector('h1:not([hidden] *)');
    heading?.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
  } catch (error) {
    if (stamp!==renderVersion) return;
    console.error(error);
    root.removeAttribute('aria-busy');
    view.innerHTML='<section class="paper"><h1>Could not open this view</h1><p><a href="#home">Return home</a></p></section>';
  }
}

muteButton.onclick=()=>{
  store.data.settings.mute=!store.data.settings.mute;
  apply();
  persist();
  audio.play('press');
};
app.querySelector('.skip').onclick=event=>{event.preventDefault(); root.focus();};
document.addEventListener('pointerdown',()=>{activeAt=Date.now(); audio.unlock();},{passive:true});
document.addEventListener('click',audio.unlock,{capture:true,passive:true});
document.addEventListener('click',event=>{
  const control=event.target.closest('button,a,summary');
  if (!control || control.disabled || control.matches('[data-quiet]')) return;
  audio.play(control.dataset.audio ?? (control.matches('a[href^="#"]')?'nav':'press'));
});
document.addEventListener('change',event=>{
  if (event.target.matches('.q-exercise input[type=radio],.q-exercise input[type=checkbox],#lesson-question input[type=radio]')) audio.play('select');
});
document.addEventListener('input',()=>{activeAt=Date.now();},{passive:true});
document.addEventListener('keydown',event=>{
  activeAt=Date.now();
  audio.unlock();
  if (!store.data.settings.shortcuts || !event.altKey || event.ctrlKey || event.metaKey || event.repeat ||
      event.target.closest?.('input,textarea,select,[contenteditable]')) return;
  const target={1:'home',2:'ioop2',3:'af2',4:'arcade',5:'revision',6:'collection',7:'settings'}[event.key];
  if (target) { event.preventDefault(); navigate(target); }
});
window.addEventListener('hashchange',open);
window.addEventListener('pagehide',persist);
setInterval(()=>{
  const now=Date.now();
  if (!document.hidden && /^(ioop2|af2|arcade|revision)\//.test(activePath) && now-activeAt<60_000) {
    store.data.activity.studyMs+=Math.min(5000,now-studyTick);
    persist();
  }
  studyTick=now;
},5000);

apply();
void open();

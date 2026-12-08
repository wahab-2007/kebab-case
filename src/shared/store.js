import { fresh as freshAf2, decodeSave as decodeAf2, today, unlock } from '../af2/state.js';
import { freshSave as freshJava, importSave as decodeJava } from '../ioop2/systems/save.js';

export const SAVE_KEY = 'kebab-case.v1';
const backupKey = SAVE_KEY+'.backup';
export const maxSaveSize = 4_500_000;
const plain = value=>value && typeof value==='object' && !Array.isArray(value);
const bounded = (value,max=1_000_000_000)=>Number.isSafeInteger(value) && value>=0?Math.min(value,max):0;
const level = (value,fallback)=>Number.isFinite(value)?Math.min(1,Math.max(0,value)):fallback;
const among = (value,choices,fallback)=>choices.includes(value)?value:fallback;
const date = value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const gameId = value=>typeof value==='string' && /^(af2|ioop2)\/[a-z][a-z-]{0,25}$/.test(value);
const route = value=>typeof value==='string' && /^[a-z0-9-]+(?:\/[a-z0-9-]+){0,3}$/.test(value) && value.length<100 ? value : '';

export function defaultSettings() {
  return {theme:'cosy',font:'standard',code:'standard',math:'standard',animation:'subtle',motion:false,
    shortcuts:true,mute:false,ui:.38,game:.5};
}

function preferences(raw) {
  const settings = defaultSettings();
  for (const name of ['ui','game']) settings[name] = level(raw?.[name],settings[name]);
  for (const name of ['mute','motion','shortcuts']) if (typeof raw?.[name]==='boolean') settings[name] = raw[name];
  for (const name of ['font','code','math']) settings[name] = among(raw?.[name],['standard','large','larger'],'standard');
  settings.animation = among(raw?.animation,['subtle','off'],'subtle');
  settings.theme = among(raw?.theme,['cosy','space','cream','matcha','midnight'],'cosy');
  return settings;
}

function courseData(value) {
  const {settings,...data} = value;
  return data;
}

export function freshSave() {
  return {format:'kebab-case',version:1,settings:defaultSettings(),ioop2:courseData(freshJava()),af2:courseData(freshAf2()),
    activity:{days:[],studyMs:0,last:'',courses:{ioop2:'',af2:''},recentGames:[],favourites:[],javaBests:{},javaMistakesCorrected:0,achievements:{}}};
}

function idList(values,valid,limit) {
  return Array.isArray(values)?[...new Set(values.filter(valid))].slice(0,limit):[];
}

function sanitizeActivity(raw, data) {
  if (!plain(raw)) return;
  data.days = idList(raw.days,date,367).sort();
  data.studyMs = bounded(raw.studyMs,Number.MAX_SAFE_INTEGER);
  data.last = route(raw.last);
  for (const course of ['af2','ioop2']) {
    const saved = route(raw.courses?.[course]);
    if (saved.startsWith(course+'/')) data.courses[course] = saved;
  }
  data.recentGames = idList(raw.recentGames,gameId,15);
  data.favourites = idList(raw.favourites,gameId,15);
  data.javaMistakesCorrected = bounded(raw.javaMistakesCorrected);
  if (plain(raw.achievements)) {
    data.achievements = Object.fromEntries(Object.entries(raw.achievements)
      .filter(([id,at])=>/^[a-z][a-z-]{0,32}$/.test(id) && bounded(at,8.64e15)).slice(0,30));
  }
  if (!plain(raw.javaBests)) return;
  for (const [id,score] of Object.entries(raw.javaBests).slice(0,25)) {
    if (!gameId('ioop2/'+id) || !plain(score)) continue;
    data.javaBests[id] = {score:bounded(score.score),at:bounded(score.at,8.64e15)};
  }
}

export function readImport(text) {
  if (typeof text!=='string' || text.length>maxSaveSize) throw new Error('Choose a save under 4.5 MB.');
  let raw;
  try { raw=JSON.parse(text); }
  catch { throw new Error('This file does not contain valid JSON.'); }
  if (raw?.format==='kebab-case') {
    if (raw.version!==1 || !plain(raw.ioop2) || !plain(raw.af2)) throw new Error('This kebab-case save version is unsupported.');
    const save=freshSave();
    save.settings=preferences(raw.settings);
    save.ioop2=courseData(decodeJava(JSON.stringify({...raw.ioop2,settings:{}})));
    save.af2=courseData(decodeAf2(JSON.stringify({...raw.af2,settings:{}})));
    sanitizeActivity(raw.activity,save.activity);
    return {kind:'all',save};
  }
  if (raw?.version===1 && plain(raw.lessons) && plain(raw.settings)) {
    if (plain(raw.bosses)) return {kind:'ioop2',save:courseData(decodeJava(text))};
    if (plain(raw.marks) && plain(raw.stats)) return {kind:'af2',save:courseData(decodeAf2(text))};
  }
  throw new Error('This is not a recognised study save.');
}

export function createStore(storage) {
  let data;
  for (const key of [SAVE_KEY,backupKey]) {
    try {
      const raw=storage?.getItem(key);
      if (!raw) continue;
      const imported=readImport(raw);
      if (imported.kind==='all') { data=imported.save; break; }
    } catch { /* Try the last valid backup. */ }
  }
  data ??= freshSave();

  function save() {
    if (!storage) return false;
    try {
      const encoded=JSON.stringify(data);
      if (encoded.length>maxSaveSize) return false;
      const previous=storage.getItem(SAVE_KEY);
      if (previous===encoded) return true;
      if (previous) {
        try {
          if (readImport(previous).kind==='all') storage.setItem(backupKey,previous);
        } catch { /* Keep the existing backup. */ }
      }
      storage.setItem(SAVE_KEY,encoded);
      return true;
    } catch { return false; }
  }

  function clearCourseActivity(course) {
    data.activity.courses[course]='';
    data.activity.recentGames=data.activity.recentGames.filter(id=>!id.startsWith(course+'/'));
    data.activity.favourites=data.activity.favourites.filter(id=>!id.startsWith(course+'/'));
    if (course==='ioop2') { data.activity.javaBests={}; data.activity.javaMistakesCorrected=0; }
    if (data.activity.last.startsWith(course+'/') || data.activity.last.startsWith('arcade/'+course+'/')) data.activity.last='';
    for (const id of Object.keys(data.activity.achievements)) if (id.startsWith(course+'-')) delete data.activity.achievements[id];
  }

  return {
    get data() { return data; },
    save,
    replace(imported) {
      if (imported.kind==='all') data=imported.save;
      else { data[imported.kind]=imported.save; clearCourseActivity(imported.kind); }
      return save();
    },
    reset(scope) {
      const empty=freshSave();
      if (scope==='all') data=empty;
      else if (scope==='ioop2' || scope==='af2') { data[scope]=empty[scope]; clearCourseActivity(scope); }
      return save();
    },
  };
}

export function touchStudy(data) {
  const key=today();
  if (!data.activity.days.includes(key)) data.activity.days=[...data.activity.days,key].sort().slice(-366);
}

export function award(data) {
  unlock(data.af2);
  const ioop2=data.ioop2;
  const achieved = [
    ['ioop2-first-page',Object.keys(ioop2.lessons).length>0],
    ['ioop2-mastered',Object.values(ioop2.lessons).some(item=>item.mastered)],
    ['ioop2-debug',Boolean(data.activity.javaBests.debug?.score)],
    ['ioop2-assessment',Object.keys(ioop2.bosses).length>0 || ioop2.exams.length>0],
    ['ioop2-comeback',data.activity.javaMistakesCorrected>=20],
  ];
  let awarded=false;
  for (const [id,eligible] of achieved) {
    if (eligible && !data.activity.achievements[id]) { data.activity.achievements[id]=Date.now(); awarded=true; }
  }
  return awarded;
}

export function totalXp(data) {
  const java=data.ioop2;
  const bests=Object.values(data.activity.javaBests);
  const javaXp=Object.keys(java.lessons).length*35+Object.values(java.lessons).filter(item=>item.mastered).length*10+
    Object.keys(java.bosses).length*35+java.seen.length*5+data.activity.javaMistakesCorrected*6+
    bests.reduce((sum,item)=>sum+Math.min(30,item.score),0);
  return {ioop2:javaXp,af2:data.af2.xp,total:javaXp+data.af2.xp};
}

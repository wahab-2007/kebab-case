const dayMs = 86_400_000;
const validKey = value => /^[a-z0-9-]{1,100}$/i.test(value) && !Object.hasOwn(Object.prototype, value);
const ownObject = value => value && typeof value === 'object' && !Array.isArray(value);
const integer = (number, max = 1_000_000_000) => Number.isSafeInteger(number) && number >= 0 ? Math.min(number,max) : 0;
const range = (number,fallback) => Number.isFinite(number) ? Math.max(0,Math.min(1,number)) : fallback;
const identifier = value => typeof value === 'string' && validKey(value);
const stamp = value => integer(value, 8.64e15);

export function today(date = new Date()) {
  return [date.getFullYear(), date.getMonth()+1, date.getDate()].map(unit=>String(unit).padStart(2,'0')).join('-');
}
const dateKey = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

export function fresh() {
  return {
    version: 1, settings: {},
    xp: 0, corrected: 0, correctedIds: [], stats: { total: 0, correct: 0 }, lessons: {}, marks: {}, mistakes: {},
    bookmarks: [], days: [], bests: {}, recent: [], current: '1-1', drafts: {}, exam: null, exams: [], quizzes: [], stickers: [],
  };
}

function entries(raw, convert, max = 1400) {
  if (!ownObject(raw)) return {};
  return Object.fromEntries(Object.entries(raw).slice(-max).filter(([id]) => validKey(id))
    .flatMap(([id,value]) => ownObject(value) ? [[id,convert(value)]] : []));
}

function cleanAnswer(value) {
  if (typeof value === 'string') return value.slice(0,6000);
  if (Array.isArray(value)) return value.filter(item=>typeof item === 'string').slice(0,260).map(item=>item.slice(0,1000));
  return null;
}

function cleanResponse(value) {
  return {given:cleanAnswer(value?.given), attempts:integer(value?.attempts,255),
    hint:integer(value?.hint,3),accepted:value?.accepted===true,skipped:value?.skipped===true};
}

function cleanCheckpointDraft(value) {
  const stage=integer(value.stage,2);
  if (Array.isArray(value.responses)) {
    return {stage,responses:value.responses.slice(0,3).map(cleanResponse)};
  }
  const {skipped,...response}=cleanResponse(value);
  return {stage,...response,results:Array.isArray(value.results)?value.results.slice(0,3).map(item=>item===true):[]};
}

export function decodeSave(input) {
  if (typeof input !== 'string' || input.length > 2_200_000) throw new Error('Choose an all fine. save file under 2.2 MB.');
  const raw = JSON.parse(input);
  if (!ownObject(raw) || raw.version !== 1 || !ownObject(raw.settings) || !ownObject(raw.lessons)) throw new Error('This save format is unsupported.');
  const save = fresh();
  for (const name of ['mute','motion','large']) save.settings[name] = raw.settings[name] === true;
  for (const name of ['ui','game']) save.settings[name] = range(raw.settings[name],save.settings[name]);
  save.xp = integer(raw.xp);
  save.corrected = integer(raw.corrected);
  save.correctedIds = Array.isArray(raw.correctedIds) ? [...new Set(raw.correctedIds.filter(identifier))].slice(0,1200) : [];
  save.stats.total = integer(raw.stats?.total);
  save.stats.correct = Math.min(save.stats.total,integer(raw.stats?.correct));
  save.lessons = entries(raw.lessons, value => ({ at: stamp(value.at), score: integer(value.score,3) }), 100);
  save.marks = entries(raw.marks, value => ({ tries: integer(value.tries), correct: integer(value.correct), streak: integer(value.streak,20), due: stamp(value.due), at: stamp(value.at) }));
  save.mistakes = entries(raw.mistakes, value => ({ question: cleanQuestion(value.question), given: cleanAnswer(value.given),
    at: stamp(value.at), count: integer(value.count) }), 250);
  save.bests = entries(raw.bests, value => ({
    score: integer(value.score), combo: integer(value.combo), at: stamp(value.at), attempted: integer(value.attempted), correct: integer(value.correct),
  }), 80);
  save.bookmarks = Array.isArray(raw.bookmarks) ? [...new Set(raw.bookmarks.filter(identifier))].slice(0,500) : [];
  save.stickers = Array.isArray(raw.stickers) ? [...new Set(raw.stickers.filter(identifier))].slice(0,30) : [];
  save.days = Array.isArray(raw.days) ? [...new Set(raw.days.filter(dateKey))].sort().slice(-366) : [];
  save.recent = Array.isArray(raw.recent) ? raw.recent.filter(identifier).slice(0,5) : [];
  save.current = typeof raw.current === 'string' && /^(?:10|[1-9])-(?:10|[1-9])$/.test(raw.current) ? raw.current : '1-1';
  save.drafts = entries(raw.drafts,cleanCheckpointDraft,100);
  save.exam = cleanExam(raw.exam);
  save.exams = Array.isArray(raw.exams) ? raw.exams.slice(-25).map(cleanExam).filter(Boolean) : [];
  save.quizzes = Array.isArray(raw.quizzes) ? raw.quizzes.slice(-100).filter(item=>identifier(item?.id))
    .map(item=>({id:item.id,score:integer(item.score,3),at:stamp(item.at)})) : [];
  return save;
}

function cleanQuestion(q) {
  if (!ownObject(q) || !identifier(q.id)) return null;
  const result = { id: q.id, week: integer(q.week,10), answer: cleanAnswer(q.answer) };
  for (const name of ['title','type','prompt','hint','secondHint','explanation','difficulty']) result[name] = String(q[name] ?? '').slice(0,1700);
  for (const name of ['alternatives','options','headings']) result[name] = Array.isArray(q[name]) ? cleanAnswer(q[name]) : undefined;
  if (Array.isArray(q.rows)) result.rows = q.rows.slice(0,256).map(row => cleanAnswer(row));
  if (Array.isArray(q.validOrders)) result.validOrders = q.validOrders.slice(0,20).map(row => cleanAnswer(row)).filter(Array.isArray);
  if (Array.isArray(q.domain)) result.domain = q.domain.filter(Number.isSafeInteger).slice(0,25);
  if (ownObject(q.source) && typeof q.source.label === 'string' && typeof q.source.url === 'string' &&
      /^#af2\/learn\/(?:[1-9]|10)$/.test(q.source.url)) {
    result.source = {label:q.source.label.slice(0,120),url:q.source.url.slice(0,500)};
  }
  return result;
}

function cleanExam(raw) {
  if (!ownObject(raw) || !Array.isArray(raw.items)) return null;
  const items = raw.items.slice(0,12).map(item => {
    const question = cleanQuestion(item?.question);
    return question ? { question, marks: integer(item.marks,20), manual: item.manual === true,
      answer: cleanAnswer(item.answer), flag: item.flag === true } : null;
  }).filter(Boolean);
  if (!items.length) return null;
  return { items, deadline: stamp(raw.deadline), started: stamp(raw.started), finished: raw.finished === true,
    position: integer(raw.position,items.length-1) };
}

export function touch(data, now = new Date()) {
  const date = today(now);
  if (!data.days.includes(date)) data.days = [...data.days, date].sort().slice(-366);
}

export function streak(data, current = new Date()) {
  const date = new Date(current);
  if (!data.days.includes(today(date))) date.setDate(date.getDate()-1);
  let total = 0;
  while (data.days.includes(today(date))) { total++; date.setDate(date.getDate()-1); }
  return total;
}

export function record(data, question, answer, correct, now = Date.now()) {
  const before = data.marks[question.id] ?? { tries: 0, correct: 0, streak: 0 };
  const step = correct ? Math.min(7,before.streak+1) : 0;
  data.stats.total++;
  if (correct) {
    data.stats.correct++;
    if (!before.correct) data.xp += before.tries ? 6 : 8;
    if (data.mistakes[question.id] && !data.correctedIds.includes(question.id)) {
      data.correctedIds.push(question.id);
      data.corrected++;
      data.xp += 6;
    }
  } else {
    const previous = data.mistakes[question.id];
    data.mistakes[question.id] = { question, given: answer, at: now, count: (previous?.count ?? 0)+1 };
    const keys = Object.keys(data.mistakes);
    if (keys.length > 250) delete data.mistakes[keys[0]];
  }
  data.marks[question.id] = { tries: before.tries+1, correct: before.correct+Number(correct), streak: step, at: now,
    due: now + (correct ? [0,1,3,7,10,14,21,30][step]*dayMs : 15*60_000) };
  touch(data,new Date(now));
}

export function completeLesson(data, id, score) {
  if (!data.lessons[id]) data.xp += 35;
  if (score === 3 && data.lessons[id]?.score !== 3) data.xp += 10;
  const at = Date.now();
  data.lessons[id] = { at, score: Math.max(score,data.lessons[id]?.score ?? 0) };
  data.quizzes = [...data.quizzes,{id,score,at}].slice(-100);
  data.recent = [id,...data.recent.filter(item=>item!==id)].slice(0,5);
  delete data.drafts[id];
  touch(data);
}

export function best(data, id, result) {
  const previous = data.bests[id];
  if (previous && previous.score >= result.score) return false;
  data.bests[id] = { ...result, at: Date.now() };
  if (result.score) data.xp += Math.max(0,Math.min(45,result.score)-Math.min(45,previous?.score??0));
  if (result.attempted) touch(data);
  return Boolean(result.score);
}

export const mastery = (data, week) => {
  const completed = Object.keys(data.lessons).filter(id=>id.startsWith(week+'-')).length;
  const attempts = Object.entries(data.marks).filter(([id])=>id.startsWith(week+'-') || id.startsWith('gen-'+week+'-')).map(([,mark])=>mark);
  const total = attempts.reduce((sum,mark)=>sum+mark.tries,0);
  const accuracy = total ? attempts.reduce((sum,mark)=>sum+mark.correct,0)/total : 0;
  if (completed === 10 && total >= 20 && accuracy >= .83) return 'Mastered';
  if (completed >= 6 && accuracy >= .7) return 'Proficient';
  if (completed >= 3) return 'Practising';
  return completed || total ? 'Learning' : 'Unexplored';
};

const count = data => Object.keys(data.lessons).length;
export const stickers = [
  ['first-page','First page','Complete your first lesson.','book', data=>count(data)>0],
  ['clean-sweep','Clean sweep','Finish a lesson with three first-try answers.','star', data=>Object.values(data.lessons).some(item=>item.score===3)],
  ['truth-sprout','Truth sprout','Finish the propositional logic section.','sprout', data=>Object.keys(data.lessons).filter(id=>id.startsWith('1-')).length===10],
  ['quick-paws','Quick paws','Answer ten arcade prompts in a row.','bolt', data=>Object.values(data.bests).some(item=>item.combo>=10)],
  ['moon-exam','Exam moon','Submit a mock examination.','moon', data=>data.exams.length>0],
  ['comeback','Comeback','Correct twenty missed questions.','heart', data=>data.corrected>=20],
  ['three-days','Steady paws','Build a three-day study streak.','flame', data=>streak(data)>=3],
  ['whole-notebook','Whole notebook','Finish all 100 checkpoints.','award', data=>count(data)===100],
];

export function unlock(data) {
  const found = stickers.filter(([id,,,,eligible])=>!data.stickers.includes(id) && eligible(data));
  data.stickers.push(...found.map(([id])=>id));
  return found;
}

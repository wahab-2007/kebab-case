const modes=new Set(['learn','yield','weak','mock']);
const safeId=id=>typeof id==='string' && /^[a-z0-9-]{1,96}$/.test(id) && !Object.hasOwn(Object.prototype,id);
const count=(value,max)=>Number.isSafeInteger(value)&&value>=0?Math.min(value,max):0;
const picks=values=>Array.isArray(values)?[...new Set(values.filter(value=>Number.isInteger(value)&&value>=0&&value<8))]:[];

export function cleanCramProgress(raw) {
  const data={topics:{},active:null,bookmarks:[],recent:[]};
  data.bookmarks=Array.isArray(raw?.bookmarks)?[...new Set(raw.bookmarks.filter(safeId))].slice(0,500):[];
  data.recent=Array.isArray(raw?.recent)?raw.recent.filter(safeId).slice(0,60):[];
  if (raw?.topics && typeof raw.topics==='object') {
    for (const [id,item] of Object.entries(raw.topics).slice(0,150)) {
      if (!safeId(id)||!item||typeof item!=='object') continue;
      data.topics[id]={attempts:count(item.attempts,10_000_000),correct:count(item.correct,count(item.attempts,10_000_000)),
        weakness:count(item.weakness,12),streak:count(item.streak,100),week:count(item.week,9)};
    }
  }
  const active=raw?.active;
  if (!modes.has(active?.mode)||!Array.isArray(active.ids)) return data;
  const ids=[...new Set(active.ids.filter(safeId))].slice(0,500);
  if (!ids.length) return data;
  const replies={};
  for (const id of ids) {
    const reply=active.replies?.[id];
    if (!reply || !Array.isArray(reply.answer)) continue;
    replies[id]={answer:picks(reply.answer),checked:reply.checked===true,correct:reply.correct===true,first:reply.first===true};
  }
  data.active={mode:active.mode,ids,position:count(active.position,ids.length-1),replies,
    selection:picks(active.selection),deadline:count(active.deadline,8.64e15),complete:active.complete===true,
    review:active.review===true,recorded:active.recorded===true};
  return data;
}

export function logCramAnswer(progress,question,correct) {
  const old=progress.topics[question.lessonId]??{attempts:0,correct:0,weakness:0,streak:0};
  progress.topics[question.lessonId]={
    week:question.week,attempts:old.attempts+1,correct:old.correct+Number(correct),
    weakness:correct?Math.max(0,old.weakness-2):Math.min(12,old.weakness+3),
    streak:correct?Math.min(100,old.streak+1):0,
  };
  progress.recent=[question.id,...progress.recent.filter(id=>id!==question.id)].slice(0,60);
}

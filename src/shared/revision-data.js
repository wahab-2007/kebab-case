const java=()=>import('../ioop2/curriculum/index.js');
const af2=()=>Promise.all([import('../af2/course/index.js'),import('../af2/questions.js')]);

export function matchesReview(row,filter,now=Date.now()) {
  if (filter.week!=='' && Number(filter.week)!==row.week) return false;
  if (filter.type && filter.type!==row.question.type) return false;
  if (filter.difficulty && filter.difficulty!==row.difficulty) return false;
  if (filter.topic && !row.topic.toLowerCase().includes(filter.topic.toLowerCase())) return false;
  if (filter.subtopic && !row.subtopic.toLowerCase().includes(filter.subtopic.toLowerCase())) return false;
  if (filter.progress==='due') return Boolean(row.review && row.review.due<=now);
  if (filter.progress==='wrong') return Boolean(row.mistake);
  if (filter.progress==='new') return !row.attempted;
  if (filter.progress==='marked') return row.bookmarked;
  if (filter.progress==='weak') return row.weak;
  return true;
}

async function javaRows(data,mistakesOnly) {
  const {curriculum}=await java();
  const {weeks}=await import('../ioop2/curriculum/weeks.js');
  const save=data.ioop2;
  const weak=new Set(Object.values(save.review).filter(item=>item.misses && item.streak<2).flatMap(item=>item.concepts));
  return [...curriculum.exerciseIndex.values()].flatMap(({exercise:question,lesson})=>{
    const review=save.review[question.id];
    const mistake=review?.misses?review:null;
    if (mistakesOnly && !mistake) return [];
    const topic=weeks.find(({week})=>lesson.week===week)?.topic??'Java from zero';
    return [{
      course:'ioop2',week:lesson.week,topic,subtopic:[lesson.title,...lesson.concepts].join(' · '),question,lesson,
      difficulty:lesson.week===0||['single','blank','truefalse'].includes(question.type)?'guided':'independent',
      review,mistake,attempted:Boolean(review)||save.seen.includes(question.id),bookmarked:save.bookmarks.includes(question.id),
      weak:lesson.concepts.some(concept=>weak.has(concept)),at:review?.at??0,
    }];
  });
}

async function af2Rows(data,mistakesOnly) {
  const [{loadBank,weeks},{practiceBank,generated}]=await af2();
  const save=data.af2;
  const available=new Map();
  if (!mistakesOnly) {
    for (const question of practiceBank(await loadBank())) available.set(question.id,question);
    for (const id of save.bookmarks) {
      const match=/^gen-(\d+)-(\d+)-([\w-]+)$/.exec(id);
      if (match && +match[1]>=1 && +match[1]<=10 && !available.has(id)) available.set(id,generated(+match[1],+match[2],match[3]));
    }
  }
  const missed=Object.values(save.mistakes).filter(item=>item.question);
  const weak=new Set(missed.filter(({question})=>(save.marks[question.id]?.streak??0)<2).map(item=>item.question.week));
  for (const {question} of missed) available.set(question.id,question);
  return [...available.values()].map(question=>{
    const review=save.marks[question.id], mistake=save.mistakes[question.id];
    return {course:'af2',week:question.week,topic:weeks[question.week-1]?.name??'AF2',
      subtopic:question.title??'',question,difficulty:question.difficulty,review,mistake,
      attempted:Boolean(review),bookmarked:save.bookmarks.includes(question.id),weak:weak.has(question.week),at:mistake?.at??0};
  });
}

export async function loadRevision(data,course,mistakesOnly=false) {
  if (course==='ioop2') return javaRows(data,mistakesOnly);
  if (course==='af2') return af2Rows(data,mistakesOnly);
  const rows=await Promise.all([javaRows(data,mistakesOnly),af2Rows(data,mistakesOnly)]);
  return rows.flat();
}

export function selectReview(rows,filter,count,random=Math.random) {
  const now=Date.now();
  const selected=rows.filter(row=>matchesReview(row,filter,now)).map(row=>({
    row,priority:Number(row.review?.due<=now)*2+Number(Boolean(row.mistake)&&!(row.review?.streak>1))+random(),
  })).sort((a,b)=>b.priority-a.priority);
  if (filter.course!=='all') return selected.slice(0,count).map(item=>item.row);
  const perCourse=['ioop2','af2'].map(course=>selected.filter(({row})=>row.course===course).map(({row})=>row));
  let turn=Number((perCourse[1][0]?.review?.due??Infinity)<(perCourse[0][0]?.review?.due??Infinity));
  const result=[];
  while (result.length<count && (perCourse[0].length||perCourse[1].length)) {
    result.push(perCourse[turn].shift()??perCourse[1-turn].shift());
    turn=1-turn;
  }
  return result;
}

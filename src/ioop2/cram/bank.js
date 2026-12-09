import { adaptExercise } from './adapt.js';

const priority={trace:5,output:4,multi:3,bug:3,mixed:3,diagram:2,scenario:2,single:1,truefalse:0};
function pickLesson(lesson) {
  const pool=lesson.exercises.map(exercise=>adaptExercise(exercise,lesson)).filter(Boolean);
  const shown=new Set();
  const ranked=pool.toSorted((a,b)=>(priority[b.kind]??0)-(priority[a.kind]??0));
  const selected=[];
  for (const question of ranked) {
    if (shown.has(question.kind)) continue;
    selected.push(question);
    shown.add(question.kind);
    if (selected.length===3) return selected;
  }
  return [...selected,...ranked.filter(question=>!selected.includes(question))].slice(0,3);
}

export function buildCramBank(curriculum, extra=[]) {
  const lessons=curriculum.ordered.filter(lesson=>lesson.week>=1&&lesson.week<=9);
  const questions=[];
  for (const lesson of lessons) {
    questions.push(...extra.filter(question=>question.lessonId===lesson.id),...pickLesson(lesson));
  }
  for (const exercises of Object.values(curriculum.challengeBank)) {
    for (const exercise of exercises) {
      const lesson=curriculum.byId.get(exercise.lessonId)??lessons.find(item=>item.week===Number(exercise.id.split('-')[1]));
      const question=lesson&&adaptExercise(exercise,lesson,true);
      if (question) questions.push(question);
    }
  }
  const seen=new Set();
  const selected=questions.filter(item=>{
    const key=[item.prompt.trim(),item.code??''].join('\n');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const example=selected.find(item=>item.id==='cram-postfix');
  return example?[example,...selected.filter(item=>item!==example)]:selected;
}

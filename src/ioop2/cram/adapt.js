import { gradeExercise } from '../exercises/grading.js';

const choiceTypes=new Set(['single','multi','bug','diagram','trace','scenario','mixed','truefalse']);
export function outputOptions(output) {
  const choices=[
    {text:output||'(no output)',detail:'The shown instructions produce this exact output.'},
    {text:'Compilation error',detail:'This question has a valid compiled example. A compiler error happens before execution begins.'},
    {text:'Runtime exception',detail:'This example runs to completion. A runtime exception would interrupt the normal execution path.'},
  ];
  const alternative=output.includes('\n') ? output.split('\n').slice(0,-1).join('\n') :
    output.replace(/-?\d+/,value=>String(Number(value)+1));
  if (alternative!==output) {
    const detail=output.includes('\n')?'This omits the last line the example prints.':'This changes a printed number. Trace the value at the print statement.';
    choices.push({text:alternative||'(no output)',detail});
  } else if (output) {
    choices.push({text:'(no output)',detail:'A print instruction is reached, so the console is not empty.'});
  }
  return choices;
}

export function adaptExercise(exercise,lesson,assessment=false) {
  if (!exercise.explanation?.trim()) return;
  const kind=exercise.type;
  if (!choiceTypes.has(kind) && kind!=='output') return;
  if (kind==='output' && (typeof exercise.answer!=='string' || !exercise.code)) return;
  const multi=kind==='multi';
  const rawOptions=kind==='truefalse'?['True','False']:exercise.options;
  const output=kind==='output';
  const options=output?outputOptions(exercise.answer):rawOptions?.map((text,index)=>({
    text,detail:exercise.feedback?.[index]??'',
  }));
  if (!options || options.length<2 || options.length>8 || new Set(options.map(item=>item.text)).size!==options.length) return;
  const expected=output?[0]:kind==='truefalse'?[Number(!exercise.answer)]:multi?exercise.answer:[exercise.answer];
  if (!expected?.length || !expected.every(index=>Number.isInteger(index)&&index>=0&&index<options.length)) return;
  const otherCorrect=!multi && !output && kind!=='truefalse'
    ? options.flatMap((_,index)=>gradeExercise(exercise,index).correct?[index]:[])
    : expected;
  if (!multi&&otherCorrect.length!==1) return;
  return {
    id:exercise.id, lessonId:lesson.id, week:lesson.week, topic:lesson.title, concepts:lesson.concepts??[],
    difficulty:lesson.difficulty??'foundation', assessment, exercise, kind, multi,
    prompt:exercise.prompt, code:exercise.code, diagram:exercise.diagram, options,
    answer:expected, explanation:exercise.explanation, hint:exercise.hint,
    example:lesson.example, notes:lesson.steps??[], steps:exercise.steps,
    alternatives:multi?(exercise.equivalent??[]):[],
  };
}

export function correctChoice(question,selection) {
  return [question.answer,...(question.alternatives??[])].some(answer=>
    Array.isArray(answer) && selection.length===answer.length &&
    new Set(selection).size===selection.length && answer.every(index=>selection.includes(index)));
}

export function orderedChoices(question) {
  const indices=question.options.map((_,index)=>index);
  if (question.exercise?.type!=='output') return indices;
  const hash=[...question.id].reduce((value,char)=>Math.imul(value,31)+char.charCodeAt(0),0)>>>0;
  const offset=hash%indices.length;
  return [...indices.slice(offset),...indices.slice(0,offset)];
}

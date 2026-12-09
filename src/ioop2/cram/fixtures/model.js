export function fixture(id,lessonId,kind,prompt,code,options,answer,explanation,rule,steps,expect) {
  return {
    id:'cram-'+id,lessonId,week:Number(lessonId.split('-')[0].slice(1)),kind,prompt,code,
    options:options.map(([text,detail])=>({text,detail})),answer:Array.isArray(answer)?answer:[answer],
    multi:Array.isArray(answer),explanation,rule,outcome:expect.type,trace:steps.length?{steps}:undefined,expect,
  };
}

export const step=(line,why,state,details={})=>({line,why,state,...details});

export function attachFixtures(fixtures,curriculum) {
  return fixtures.map(question=>{
    const lesson=curriculum.byId.get(question.lessonId);
    if (!lesson) throw new Error('Unknown cram lesson '+question.lessonId);
    return {...question,topic:lesson.title,concepts:lesson.concepts,difficulty:lesson.difficulty,
      lessonId:lesson.id,notes:lesson.steps,example:lesson.example};
  });
}

import { recordMistake, reviewExercise } from './systems/save.js';

export function recordJavaAnswer(ctx,exercise,lesson,correct,first,given,revision=false) {
  const data=ctx.store.data;
  const save=data.ioop2;
  save.stats.answers++;
  if (first) save.stats.firstAnswers++;
  const previous=save.review[exercise.id];
  if (correct) {
    if (!save.seen.includes(exercise.id)) save.seen.push(exercise.id);
    if (previous?.misses && !save.correctedIds.includes(exercise.id)) {
      save.correctedIds.push(exercise.id);
      data.activity.javaMistakesCorrected++;
    }
    save.stats.correct++;
    if (first) save.stats.firstCorrect++;
    if (revision || previous) reviewExercise(save,exercise.id,true);
  } else {
    recordMistake(save,exercise.id,lesson?.concepts ?? [],Date.now(),given);
  }
  ctx.save({study:true});
}

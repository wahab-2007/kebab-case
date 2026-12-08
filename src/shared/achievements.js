import { stickers } from '../af2/state.js';

export const javaStickers = [
  ['ioop2-first-page','First Java page','Complete an IOOP2 lesson.','book',data=>Object.keys(data.ioop2.lessons).length>0],
  ['ioop2-mastered','Clean compile','Finish a Java lesson with every answer correct on the first try.','star',data=>Object.values(data.ioop2.lessons).some(item=>item.mastered)],
  ['ioop2-debug','Bug finder','Solve a challenge in Debug Dungeon.','bolt',data=>Boolean(data.activity.javaBests.debug?.score)],
  ['ioop2-assessment','Java notebook','Pass a course assessment or submit a Java practice exam.','award',data=>Object.keys(data.ioop2.bosses).length>0||data.ioop2.exams.length>0],
  ['ioop2-comeback','Second pass','Correct twenty different Java mistakes.','heart',data=>data.activity.javaMistakesCorrected>=20],
];

export const achievementIds = new Set([...javaStickers.map(([id])=>id),...stickers.map(([id])=>'af2-'+id)]);

export function latestAchievement(data) {
  const earned=data.activity.achievements;
  const [id]=Object.entries(earned).sort(([,a],[,b])=>b-a)[0]??[];
  if (!id) return '';
  if (id.startsWith('af2-')) return stickers.find(([key])=>key===id.slice(4))?.[1]??'';
  return javaStickers.find(([key])=>key===id)?.[1]??'';
}

import { stickers } from '../af2/state.js';
import { escape, header, icon } from './ui.js';

const javaStickers = [
  ['ioop2-first-page','First Java page','Complete an IOOP2 lesson.','book'],
  ['ioop2-mastered','Clean compile','Finish a Java lesson with all answers correct on the first try.','star'],
  ['ioop2-debug','Bug finder','Solve a challenge in Debug Dungeon.','bolt'],
  ['ioop2-assessment','Java notebook','Pass a weekly or final assessment, or submit a Java practice exam.','award'],
  ['ioop2-comeback','Second pass','Correct twenty previous Java mistakes.','heart'],
];
export function show(ctx) {
  const data=ctx.store.data;
  const entries=[
    ...javaStickers.map(sticker=>[...sticker,'IOOP2',Boolean(data.activity.achievements[sticker[0]])]),
    ...stickers.map(([id,name,task,glyph])=>[id,name,task,glyph,'AF2',data.af2.stickers.includes(id)]),
  ];
  ctx.root.innerHTML=`${header('Sticker collection',`${entries.filter(entry=>entry.at(-1)).length} of ${entries.length} earned`)}
    <ul class="sticker-grid">${entries.map(([,name,task,glyph,course,earned],index)=>`<li class="paper sticker-card" data-earned="${earned}">
      <div class="sticker-art" aria-hidden="true" data-tone="${index%3}">${icon(glyph,31)}</div>
      <div><small>${course} · ${earned?'Earned':'Locked'}</small><h2>${escape(name)}</h2><p>${escape(task)}</p></div>
    </li>`).join('')}</ul>`;
}

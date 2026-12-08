import { stickers } from '../af2/state.js';
import { escape, header, icon } from './ui.js';

import { javaStickers } from './achievements.js';

export function show(ctx) {
  const data=ctx.store.data;
  const entries=[
    ...javaStickers.map(([id,name,task,art])=>[id,name,task,art,'IOOP2',Boolean(data.activity.achievements[id])]),
    ...stickers.map(([id,name,task,glyph])=>[id,name,task,glyph,'AF2',data.af2.stickers.includes(id)]),
  ];
  ctx.root.innerHTML=`${header('Sticker collection',`${entries.filter(entry=>entry.at(-1)).length} of ${entries.length} earned`)}
    <ul class="sticker-grid">${entries.map(([,name,task,glyph,course,earned],index)=>`<li class="paper sticker-card" data-earned="${earned}">
      <div class="sticker-art" aria-hidden="true" data-tone="${index%3}">${icon(glyph,31)}</div>
      <div><small>${course} · ${earned?'Earned':'Locked'}</small><h2>${escape(name)}</h2><p>${escape(task)}</p></div>
    </li>`).join('')}</ul>`;
}

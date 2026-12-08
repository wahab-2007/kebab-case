import { loadWeek, weeks } from './course/index.js';
import { escape, header, icon, link, meter } from './ui.js';

const checkpoints = weeks.flatMap(({number:week,length}) =>
  Array.from({length}, (_,i)=>({week, position:i+1, id:`${week}-${i+1}`}))
);

export async function show(ctx) {
  const data = ctx.store.data;
  const current = checkpoints.find(item=>item.id===data.current && !data.lessons[item.id]);
  const next = current ?? checkpoints.find(item=>!data.lessons[item.id]) ?? checkpoints[0];
  const done = checkpoints.filter(item=>data.lessons[item.id]).length;
  const finished = done === checkpoints.length;
  const lesson = (await loadWeek(next.week))[next.position-1];
  if (!ctx.current()) return;
  const requested = ctx.page === 'learn' ? weeks.find(week=>week.number===Number(ctx.parts[0])) : undefined;
  const openWeek = requested?.number ?? next.week;
  const label = finished ? 'Review lessons' : done || data.drafts[next.id] ? 'Continue studying' : 'Start learning';

  ctx.root.innerHTML = `<div class="course-page">
    <section class="paper course-intro">
      <div class="course-planet" aria-hidden="true"><span></span></div>
      ${header('AF2 study route', 'COMPSCI 2003', '')}
      <section class="course-overview" aria-label="Course progress">
        <div class="course-progress">
          <p><strong>${done} of ${checkpoints.length}</strong> checkpoints complete</p>
          ${meter(done,checkpoints.length,'AF2 completion')}
        </div>
        <div class="course-resume row">
          ${link(label,`learn/${next.week}/${next.position}`)}
          ${finished ? '' : `<span class="muted">Week ${next.week} · ${escape(lesson.title)}</span>`}
        </div>
      </section>
    </section>
    <section class="course-route" aria-label="Course weeks">
      ${weeks.map(week=>`<details class="course-week" data-week="${week.number}" ${week.number===openWeek?'open':''}>
        <summary class="course-week-link">
          <span class="week-index">Week ${week.number}</span><strong>${escape(week.name)}</strong>
          <small>${checkpoints.filter(item=>item.week===week.number && data.lessons[item.id]).length}/${week.length}</small>
          <span class="week-chevron" aria-hidden="true"></span>
        </summary>
        <div data-week-content></div>
      </details>`).join('')}
    </section>
  </div>`;

  async function showCheckpoints(section) {
    if (!section.open || section.dataset.loaded) return;
    section.dataset.loaded = 'true';
    const content = section.querySelector('[data-week-content]');
    try {
      const number = Number(section.dataset.week);
      const lessons = await loadWeek(number);
      if (!ctx.current()) return;
      content.innerHTML = `<ol class="checkpoints" aria-label="Week ${number} checkpoints">
        ${lessons.map(item=>{
          const complete = Boolean(data.lessons[item.id]);
          const active = !finished && next.id===item.id;
          const status = complete ? 'Complete' : data.drafts[item.id] ? 'In progress' : active ? 'Next up' : '';
          return `<li><a class="checkpoint" href="#af2/learn/${number}/${item.index}" ${active?'aria-current="step"':''}>
            <span class="checkpoint-index" aria-hidden="true">${String(item.index).padStart(2,'0')}</span>
            <span>${escape(item.title)}</span><span class="checkpoint-status">${status} ${icon(complete?'check':'arrow',15)}</span>
          </a></li>`;
        }).join('')}
      </ol>`;
    } catch {
      delete section.dataset.loaded;
      content.innerHTML = '<p class="week-error" role="status">Could not load this week. Close and reopen it to retry.</p>';
    }
  }

  const sections = [...ctx.root.querySelectorAll('.course-week')];
  for (const section of sections) section.addEventListener('toggle',()=>showCheckpoints(section));
  await showCheckpoints(sections[openWeek-1]);
}

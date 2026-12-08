import { ioop2, af2 } from './lesson-index.js';
import { header, meter, escape } from './ui.js';
import { mastery } from '../af2/state.js';
import { weeks as javaWeeks } from '../ioop2/curriculum/weeks.js';
import { weeks as mathsWeeks } from '../af2/course/index.js';

export function topicProgress(data,course) {
  const index=course==='ioop2'?ioop2:af2;
  const topics=course==='ioop2'?[{week:0,topic:'Java from zero'},...javaWeeks]:
    mathsWeeks.map(topic=>({week:topic.number,topic:topic.name}));
  return topics.map(({week,topic})=>{
    const lessons=index.filter(item=>item[2]===week);
    const records=lessons.map(([id])=>data[course].lessons[id]).filter(Boolean);
    const firstTry=records.filter(item=>course==='ioop2'?item.mastered:item.score===3).length;
    const status=course==='af2'?mastery(data.af2,week):
      firstTry===lessons.length?'Mastered':records.length===lessons.length?'Complete':records.length?'Learning':'Unexplored';
    return {week,topic,done:records.length,firstTry,total:lessons.length,status,
      route:course==='ioop2'?('ioop2/lesson/'+lessons[0][0]):('af2/learn/'+week)};
  });
}

export function showMastery(ctx) {
  ctx.root.innerHTML=`<a class="course-back" href="#revision">← Revision</a>${header('Topic mastery')}
    <div class="layout-two">${['ioop2','af2'].map(course=>`<section class="paper stack"><h2>${course.toUpperCase()}</h2>
      ${topicProgress(ctx.store.data,course).map(topic=>`<article class="topic-progress"><div class="row">
        <strong><a href="#${topic.route}">${escape(topic.topic)}</a></strong><small>${topic.status}</small></div>
        ${meter(topic.done,topic.total,topic.topic+' completion')}<small>${topic.done} of ${topic.total} complete · ${topic.firstTry} first-try completions</small>
      </article>`).join('')}</section>`).join('')}</div>`;
}

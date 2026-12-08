import { escape, header, icon, link, meter } from './ui.js';
import { courseLabels, courseNames, courseProgress, dueCounts, nextLevel, studyStreak, studyTime } from './progress.js';
import { latestAchievement } from './achievements.js';
import { totalXp } from './store.js';

function courseCard(data, course) {
  const {done,total,strong,title,route}=courseProgress(data,course);
  const xp=totalXp(data)[course];
  return `<article class="course-card paper">
    <div class="course-card-heading">
      <div class="course-card-title">
        <h2><a href="#${course}">${courseLabels[course]}</a></h2>
        <p>${courseNames[course]}</p>
      </div>
      <div class="course-art ${course}-art" aria-hidden="true"><span></span><i></i></div>
    </div>
    <div class="course-card-content">
      <div class="row course-stat"><span><strong>${done}</strong> of ${total} complete</span><span>${strong} mastered · ${xp} XP</span></div>
      ${meter(done,total,courseLabels[course]+' progress')}
      <p class="next-lesson">${escape(title)}</p>
      <div class="row">${link(done||data.activity.courses[course]?'Continue '+courseLabels[course]:'Start '+courseLabels[course],route)}${link('Course route',course,'secondary',false)}</div>
    </div>
  </article>`;
}

export function show(ctx) {
  const {data}=ctx.store;
  const due=dueCounts(data);
  const xp=totalXp(data).total;
  const last=data.activity.last;
  const recent=[...Object.values(data.af2.mistakes).filter(item=>item.question).map(item=>({
    label:item.question.title||item.question.prompt,route:`af2/practice/retry/${item.question.id}`,at:item.at,
  })),...Object.entries(data.ioop2.review).filter(([,item])=>item.misses).map(([id,item])=>({
    label:item.concepts[0]||'Java exercise',route:'ioop2/revision/'+id,at:item.at,
  }))].sort((a,b)=>b.at-a.at).slice(0,3);
  const best=Math.max(0,...Object.values(data.af2.bests).map(item=>item.score),...Object.values(data.activity.javaBests).map(item=>item.score));
  const unlocked=Object.keys(data.activity.achievements).filter(id=>id.startsWith('ioop2-')).length+data.af2.stickers.length;
  const latest=latestAchievement(data);
  const questions=data.af2.stats.total+data.ioop2.stats.answers;
  ctx.root.innerHTML=`<div class="home-heading">${header('Study')}${last?link('Resume last activity',last,'secondary'):''}</div>
    <div class="course-grid">${courseCard(data,'ioop2')}${courseCard(data,'af2')}</div>
    <dl class="study-stats paper">
      <div><dt>Study streak</dt><dd>${studyStreak(data)} days</dd></div>
      <div><dt>Progress</dt><dd>Level ${nextLevel(xp)} <span>· ${xp} XP</span></dd></div>
      <div><dt>Study time</dt><dd>${studyTime(data)}</dd></div>
      <div><dt>Questions</dt><dd>${questions} <span>· ${data.af2.stats.correct+data.ioop2.stats.correct} correct</span></dd></div>
    </dl>
    <div class="home-tools">
      <section class="paper home-tool"><div class="tool-icon" aria-hidden="true">${icon('book',21)}</div>
        <div><h2><a href="#revision">Revision</a></h2><p>${due.ioop2+due.af2} questions due</p></div>
        ${recent.length?`<ul class="recent-list">${recent.map(item=>`<li><a href="#${escape(item.route)}">${escape(item.label)}</a></li>`).join('')}</ul>`:'<p>Missed questions appear here after practice.</p>'}</section>
      <section class="paper home-tool"><div class="tool-icon" aria-hidden="true">${icon('game',21)}</div>
        <div><h2><a href="#arcade/af2/logic/daily">Daily challenge</a></h2><p>Infinite Propositional Logic</p></div>
        <p>${best?`Top arcade score ${best}`:'Play today’s shared set of formulas.'}</p></section>
      <section class="paper home-tool"><div class="tool-icon" aria-hidden="true">${icon('award',21)}</div>
        <div><h2><a href="#collection">Collection</a></h2><p>${unlocked} stickers earned</p></div>
        <p>${latest?'Latest sticker · '+escape(latest):'See your course and arcade achievements.'}</p></section>
    </div>`;
}

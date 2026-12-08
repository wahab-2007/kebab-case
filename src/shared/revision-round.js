import '../ioop2/exercises/exercises.css';
import '../ioop2/ui/style.css';
import { af2Context } from '../af2/main.js';
import { mountQuestion } from '../af2/exercise.js';
import { mountExercise } from '../ioop2/exercises/index.js';
import { formatAnswer } from '../ioop2/ui/learning.js';
import { recordJavaAnswer } from '../ioop2/progress.js';
import { button, escape, header, link, meter } from './ui.js';
import { courseLabels } from './progress.js';

export function mountRound(ctx,rows) {
  let index=0;
  let score=0;
  let current;
  let active=true;
  ctx.root.innerHTML=`${header('Revision round')}<section class="paper game-stage stack"><div data-review-status></div><div data-review-area></div></section>`;
  const status=ctx.root.querySelector('[data-review-status]');
  const area=ctx.root.querySelector('[data-review-area]');
  ctx.cleanup(()=>{active=false; current?.destroy();});

  function advance(first) {
    if (!active) return;
    score+=Number(first);
    index++;
    current?.destroy();
    current=undefined;
    if (index<rows.length) { draw(true); return; }
    active=false;
    status.replaceChildren();
    area.className='finish-card';
    area.innerHTML=`<h2 tabindex="-1">Revision complete</h2><p>${score} of ${rows.length} solved on the first try.</p>
      ${link('Back to revision','revision','primary',false)}`;
    area.querySelector('h2').focus({preventScroll:true});
    ctx.play('lesson');
  }

  function draw(focus=false) {
    const row=rows[index];
    status.innerHTML=`<div class="lesson-label row"><strong>Question ${index+1} of ${rows.length}</strong>
      <small>${courseLabels[row.course]} · ${escape(row.topic)}</small></div>${meter(index,rows.length,'Revision progress')}`;
    area.className=row.course==='ioop2'?'mixed-java':'';
    if (row.course==='af2') {
      mountQuestion(area,row.question,af2Context(ctx,'practice',[]),{
        label:index===rows.length-1?'Finish revision':'Next question',next:advance,
      });
    } else {
      area.innerHTML=`<div data-java-review></div><div class="row review-actions">
        ${button('Next question','primary','data-review-next disabled')}${button('Show solution','small','data-review-solution')}
        ${button(row.bookmarked?'Remove bookmark':'Bookmark','small','data-review-bookmark')}</div>
        <div data-java-solution aria-live="polite"></div>`;
      const next=area.querySelector('[data-review-next]');
      if (index===rows.length-1) next.textContent='Finish revision';
      const solution=area.querySelector('[data-review-solution]');
      let attempts=0;
      let clean=false;
      let answered=false;
      let revealed=false;
      let given;
      current=mountExercise(area.querySelector('[data-java-review]'),row.question,{
        onAnswer:value=>{given=value;},
        onCheck(result) {
          if (answered) return;
          attempts++;
          recordJavaAnswer(ctx,row.question,row.lesson,result.correct,attempts===1&&!revealed,given,true);
          ctx.play(result.correct?'correct':'wrong');
          if (result.correct) {
            answered=true;
            clean=attempts===1&&!revealed;
            next.disabled=false;
            next.focus();
          }
        },
      });
      next.onclick=()=>advance(clean);
      solution.onclick=()=>{
        if (!attempts) recordJavaAnswer(ctx,row.question,row.lesson,false,false,given,true);
        revealed=true;
        area.querySelector('[data-java-solution]').innerHTML=`<div class="feedback hint"><strong>Worked solution</strong>
          <pre>${escape(formatAnswer(row.question))}</pre><p>${escape(row.question.explanation)}</p></div>`;
        next.disabled=false;
        solution.disabled=true;
      };
      const bookmark=area.querySelector('[data-review-bookmark]');
      bookmark.onclick=()=>{
        const bookmarks=ctx.store.data.ioop2.bookmarks;
        const position=bookmarks.indexOf(row.question.id);
        if (position>=0) bookmarks.splice(position,1);
        else bookmarks.push(row.question.id);
        bookmark.textContent=position>=0?'Bookmark':'Remove bookmark';
        ctx.persist();
      };
    }
    if (focus) {
      const heading=area.querySelector('.q-prompt,.question-prompt');
      if (heading) { heading.tabIndex=-1; heading.focus({preventScroll:true}); }
    }
  }
  draw();
}

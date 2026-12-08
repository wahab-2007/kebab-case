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
  const responses=rows.map(()=>({}));
  const done=item=>item.accepted||item.hint===3;
  let current;
  let active=true;
  ctx.root.innerHTML=`${header('Revision round')}<section class="paper game-stage stack"><div data-review-status></div><div data-review-area></div><div class="row round-navigation"></div></section>`;
  const status=ctx.root.querySelector('[data-review-status]');
  const area=ctx.root.querySelector('[data-review-area]');
  const nav=ctx.root.querySelector('.round-navigation');
  ctx.cleanup(()=>{active=false; current?.destroy();});

  function advance() {
    if (!active) return;
    if (index<rows.length-1) { move(index+1); return; }
    const pending=responses.findIndex(response=>!done(response));
    if (pending<0) { finish(); return; }
    current?.destroy();
    current=undefined;
    nav.replaceChildren();
    area.innerHTML=`<section class="finish-card"><h2 tabindex="-1">Review unanswered questions</h2>
      <div class="row">${button('Review questions','primary','data-review-pending')}
      ${button('Finish with unanswered questions','secondary','data-finish-unanswered')}</div></section>`;
    area.querySelector('h2').focus();
    area.querySelector('[data-review-pending]').onclick=()=>move(pending);
    area.querySelector('[data-finish-unanswered]').onclick=finish;
  }

  function move(position) {
    current?.destroy();
    current=undefined;
    index=position;
    draw(true);
  }

  function finish() {
    current?.destroy();
    current=undefined;
    const score=responses.filter(item=>item.accepted&&item.attempts===1&&!item.hint).length;
    nav.replaceChildren();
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
    const response=responses[index];
    status.innerHTML=`<div class="lesson-label row"><strong>Question ${index+1} of ${rows.length}</strong>
      <small>${courseLabels[row.course]} · ${escape(row.topic)}</small></div>${meter(responses.filter(done).length,rows.length,'Revision progress')}`;
    nav.innerHTML=button('Previous question','secondary',index?'':'disabled')+
      button('Skip question','secondary',done(response)?'hidden':'');
    nav.firstElementChild.onclick=()=>move(index-1);
    const skip=nav.lastElementChild;
    skip.onclick=advance;
    area.className=row.course==='ioop2'?'mixed-java':'';
    if (row.course==='af2') {
      mountQuestion(area,row.question,af2Context(ctx,'practice',[]),{
        initial:response, remember:state=>{Object.assign(response,state);skip.hidden=done(response);},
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
      next.disabled=!done(response);
      current=mountExercise(area.querySelector('[data-java-review]'),row.question,{
        initialAnswer:response.given,
        onAnswer:value=>{
          response.given=value;
          response.accepted=false;
          next.disabled=!done(response);
          skip.hidden=done(response);
        },
        onCheck(result) {
          if (response.accepted) return;
          response.attempts=(response.attempts??0)+1;
          response.accepted=result.correct;
          recordJavaAnswer(ctx,row.question,row.lesson,result.correct,response.attempts===1&&!response.hint,response.given,true);
          ctx.play(result.correct?'correct':'wrong');
          if (result.correct) {
            skip.hidden=true;
            next.disabled=false;
            next.focus();
          }
        },
      });
      next.onclick=advance;
      function showSolution() {
        area.querySelector('[data-java-solution]').innerHTML=`<div class="feedback hint"><strong>Worked solution</strong>
          <pre>${escape(formatAnswer(row.question))}</pre><p>${escape(row.question.explanation)}</p></div>`;
        next.disabled=false;
        solution.disabled=true;
        skip.hidden=true;
      }
      if (response.hint===3) showSolution();
      solution.onclick=()=>{
        if (!response.attempts) recordJavaAnswer(ctx,row.question,row.lesson,false,false,response.given,true);
        response.hint=3;
        showSolution();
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

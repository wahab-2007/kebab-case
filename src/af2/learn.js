import { studyInfo } from './course/study-info.js';
import { loadWeek, weeks } from './course/index.js';
import { show as showCourse } from './home.js';
import { mountQuestion } from './exercise.js';
import { mountVisual } from './lesson-visual.js';
import { completeLesson } from './state.js';
import { button, escape, header, icon, link, meter } from './ui.js';

const firstMastery = [
  ['Is “Everyone likes maths” a proposition when referring to a fixed group at a fixed time?', 'Yes. It makes a claim that is true or false.', 'No. Only true sentences are propositions.', 'Check whether the claim has a truth value, even if you do not know it.'],
  ['If D(x) means “x is divisible by 3”, which is true on ℤ?', 'D(−6)', 'D(8)', 'A negative value can still be an integer multiple.'],
  ['Which roster equals {b,a,b}?', '{a,b}', '{a,a,b,b,c}', 'Order and repeated occurrences leave membership unchanged.'],
  ['If aₙ=4−n for n beginning at 0, what are the first two terms?', '4, 3', '3, 2', 'Start by substituting n=0.'],
  ['Given P and P → (Q ∧ R), what follows by modus ponens?', 'Q ∧ R', '¬Q ∧ ¬R', 'Use the whole consequent of the implication.'],
  ['Induction moves from n to n+2. Which bases start a proof for every n≥0?', 'P(0) and P(1)', 'P(0) alone', 'One base is needed for each parity.'],
  ['A route has 3 ways for its first leg and 7 for its second. How many two-leg routes?', '21', '10', 'Every first leg is paired with every second leg.'],
  ['Which is the sample space for tossing one coin?', '{H,T}', '{H}', 'Include all possible outcomes.'],
  ['In a simple graph, may a vertex be connected to itself by an edge?', 'No. Simple graphs have no loops.', 'Yes. Every vertex needs a loop.', 'A self-edge is called a loop.'],
  ['Is {(a,1),(a,2)} a relation from {a} to {1,2}?', 'Yes, both pairs belong to the Cartesian product.', 'No, it has two outputs for a.', 'The definition of a relation does not require a single output.'],
];

export async function show(ctx) {
  const [week,position] = ctx.parts.map(Number);
  const topic = weeks[week-1];
  if (!topic || !Number.isInteger(position) || position<1 || position>topic.length) return showCourse(ctx);
  const lessons = await loadWeek(week);
  if (ctx.current()) openLesson(ctx,lessons,lessons[position-1]);
}

function openLesson(ctx,lessons,lesson) {
  const data = ctx.store.data;
  data.current = lesson.id;
  ctx.save();
  const topic = weeks[lesson.week-1];
  const nextWeek = lesson.index < topic.length ? lesson.week : lesson.week+1;
  const nextPosition = lesson.index < topic.length ? lesson.index+1 : 1;
  const next = weeks[nextWeek-1] ? `learn/${nextWeek}/${nextPosition}` : 'home';
  const previous = lessons[lesson.index-2]?.questions[1];
  const [prompt,answer,alternative,hint] = firstMastery[lesson.week-1];
  const masteryQuestion = previous ?? { ...lesson.questions[0], id: lesson.id+'-mastery', prompt,
    answer, type:'choice', alternatives:[alternative], hint, explanation:hint };
  const questions = [...lesson.questions,masteryQuestion];
  const prior = data.drafts[lesson.id];
  let stage = prior?.stage ?? 0;
  const responses = questions.map((question,index)=>{
    if (prior?.responses) return prior.responses[index] ?? {};
    if (index===stage) return prior ?? {};
    if (index<stage && index<(prior?.results?.length??0)) {
      return prior.results[index]?{accepted:true,given:question.answer,attempts:1}:{hint:3};
    }
    return {};
  });
  const done = response=>response.accepted || response.hint===3;
  const saveDraft = ()=>{
    data.drafts[lesson.id]={stage,responses};
    ctx.store.save();
  };
  const names = ['Guided attempt','Independent practice','Mastery check'];
  const [infoTitle,info,tryThis]=studyInfo[lesson.week-1];

  ctx.root.innerHTML = `<a class="course-back" href="#af2/learn/${lesson.week}">${icon('back',15)} Week ${lesson.week}</a>
    ${header(lesson.title, '', `${topic.name} · Checkpoint ${lesson.index} of ${topic.length}`)}
    <nav class="row lesson-jump-links" aria-label="Lesson sections">
      ${button('Jump to explanation','small','data-pane="explanation"')}
      ${button('Jump to practice','small','data-pane="practice"')}
    </nav>
    <div class="layout-two lesson-layout">
      <article class="paper lesson-paper" aria-label="Explanation"><h2 id="explanation" tabindex="-1">Explanation</h2><p class="lesson-copy">${escape(lesson.summary)}</p>
        <div class="notation math"><strong>Notation</strong><p>${escape(lesson.notation)}</p></div>
        <h2>Worked example</h2><p class="worked math">${escape(lesson.example)}</p>
        <details class="card study-info"><summary>More info · ${escape(infoTitle)}</summary>
          <div><p>${escape(info)}</p><p><strong>Try this</strong> ${escape(tryThis)}</p></div></details>
        <details class="card lesson-visual"><summary>Visual demonstration</summary><div data-example-visual></div></details>
        <div class="row lesson-reference"><a href="${escape(lesson.source.url)}">${escape(lesson.source.label)} ${icon('arrow',13)}</a>
          ${[1,3,4,7,9,10].includes(lesson.week) ? link('Try in Maths Lab',`lab/${({1:'logic',3:'sets',4:'number',7:'number',9:'graph',10:'relation'})[lesson.week]}`,'small',false):''}</div>
      </article>
      <section class="paper practice-paper" aria-label="Practice"><h2 id="practice" tabindex="-1">Practice</h2><div id="lesson-meter"></div><div id="lesson-question"></div><div class="row lesson-question-nav" id="lesson-navigation"></div></section>
    </div>`;
  for (const control of ctx.root.querySelectorAll('[data-pane]')) {
    control.onclick=()=>{
      const target=ctx.root.querySelector('#'+control.dataset.pane);
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'start'});
    };
  }
  const visual=ctx.root.querySelector('.lesson-visual');
  visual.addEventListener('toggle',()=>{
    if (visual.open && !visual.dataset.mounted) {
      mountVisual(visual,lesson);
      visual.dataset.mounted='true';
    }
  });
  const questionRoot = ctx.root.querySelector('#lesson-question');
  const meterRoot = ctx.root.querySelector('#lesson-meter');

  const navigation=ctx.root.querySelector('#lesson-navigation');

  function draw(focus=false) {
    const response=responses[stage];
    meterRoot.innerHTML = `<div class="lesson-label row"><strong>${names[stage]}</strong><small>${stage+1} of 3</small></div>${meter(responses.filter(done).length,3,'Checkpoint questions completed')}`;
    navigation.innerHTML=button('Previous question','secondary',stage?'':'disabled')+
      button('Skip question','secondary',`data-skip ${done(response)?'hidden':''}`);
    navigation.firstElementChild.onclick=()=>move(stage-1);
    const skip=navigation.querySelector('[data-skip]');
    skip.onclick=()=>{ responses[stage]={...responses[stage],skipped:true}; advance(); };
    mountQuestion(questionRoot,questions[stage],ctx,{
      initial:response, remember: state=>{
        responses[stage]={...responses[stage],...state};
        skip.hidden=done(responses[stage]);
        saveDraft();
      },
      label:stage===2?'Complete checkpoint':'Next exercise',
      next:advance,
    });
    if (focus) questionRoot.querySelector('.question-prompt').focus();
  }

  function move(index) {
    stage=index;
    saveDraft();
    draw(true);
  }

  function advance() {
    if (stage<questions.length-1) { move(stage+1); return; }
    const pending=responses.findIndex(response=>!done(response));
    if (pending<0) { finish(); return; }
    saveDraft();
    navigation.replaceChildren();
    questionRoot.innerHTML=`<section class="finish-card"><h2 tabindex="-1">Review unanswered questions</h2>
      <p>You can return to a saved answer or finish with unanswered questions.</p>
      <div class="row">${button('Review questions','primary','data-review-pending')}
      ${button('Finish with unanswered questions','secondary','data-finish-unanswered')}</div></section>`;
    questionRoot.querySelector('h2').focus();
    questionRoot.querySelector('[data-review-pending]').onclick=()=>move(pending);
    questionRoot.querySelector('[data-finish-unanswered]').onclick=finish;
  }

  function finish() {
    const score=responses.filter(item=>item.accepted&&item.attempts===1&&!item.hint).length;
    const unanswered=responses.filter(item=>!done(item)).length;
    completeLesson(data,lesson.id,score);
    if (next!=='home') data.current = `${nextWeek}-${nextPosition}`;
    ctx.save();
    ctx.play('lesson');
    navigation.replaceChildren();
    meterRoot.innerHTML = meter(3,3,'Checkpoint complete');
    questionRoot.innerHTML = `<div class="finish-card"><h2 tabindex="-1">Checkpoint complete</h2>
      <p>${score} of 3 solved on the first try.${unanswered?` ${unanswered} unanswered.`:''}</p>
      <div class="row">${link(next==='home'?'Back to course':'Next checkpoint',next)}
      ${link('Practice this topic',`practice/week-${lesson.week}`,'secondary')}</div></div>`;
    questionRoot.querySelector('h2').focus();
  }
  draw();
}

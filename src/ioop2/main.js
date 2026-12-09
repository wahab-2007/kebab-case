import './exercises/exercises.css';
import './ui/style.css';
import './map/trail.css';
import { curriculum } from './curriculum/index.js';
import { referenceComparisons } from './curriculum/reference.js';
import { weeks } from './curriculum/weeks.js';
import { mapMarkup, updateMap } from './map/board.js';
import { cumulative, sample } from './curriculum/model.js';
import { javaProseRenderer } from './exercises/inline-code.js';
import {
  completeLesson, completeBoss,
  dueReviews, lessonStatus,
} from './systems/save.js';
import { escape, link } from '../shared/ui.js';
import { showLab } from './lab.js';
import { assessmentDraft, mountAssessment } from './assessment.js';
import { recordJavaAnswer } from './progress.js';
import { conceptNotesMarkup, formatAnswer, launchLearning, resultsMarkup, walkthroughMarkup } from './ui/learning.js';
import { formativeIntroMarkup, formativeListMarkup, showFormativeResults } from './ui/formative.js';
import { bindGlossary, glossaryMarkup, markGlossaryTerms, mountGlossaryTooltip } from './ui/glossary.js';

const { ordered: allLessons, byId, exerciseIndex, formativeQuizzes } = curriculum;
const formativeById = new Map(formativeQuizzes.map(quiz => [quiz.id, quiz]));
const beginnerLessons = curriculum.inWeek(0);
const lessons = allLessons.filter(lesson => lesson.week !== 0);
const challengeName = week => `Week ${week} assessment`;
const feedbackSounds = {incorrect:'wrong',question:'select',page:'nav'};

export async function show(ctx) {
  if (ctx.parts[0]==='cram') {
    const { showCram }=await import('./cram/view.js');
    if (ctx.current()) showCram(ctx,curriculum);
    return;
  }
  const root=ctx.root;
  root.innerHTML=`<div id="ioop2-course" class="app-content">
    <div class="page-intro">
      <div><p class="eyebrow">COMPSCI 2001 · IOOP2</p><h1 id="map-title" tabindex="-1">Java study route</h1></div>
      <div class="course-overview"><p id="course-progress" class="muted"></p>
        <progress id="course-meter" value="0" aria-label="Lessons completed"></progress></div>
      <div class="course-actions">
        <a class="button primary" href="#ioop2/cram">Exam Cram</a>
        <button class="button primary" id="continuous-course" data-action="continuous-course">Start continuous course</button>
        <button class="button" id="next-checkpoint" data-action="next-checkpoint"><span id="next-checkpoint-label">Next checkpoint</span></button>
        <button class="button" id="beginner-checkpoint" data-action="beginner-checkpoint">Start from zero</button>
        <p id="resume-position" class="muted" hidden></p>
      </div>
    </div>
    ${mapMarkup()}
  </div><section id="panel" aria-labelledby="panel-title" hidden>
    <header class="panel-bar"><div><p id="panel-label" class="eyebrow"></p><h1 id="panel-title" tabindex="-1"></h1></div>
      <button class="button compact" data-action="close">Course route</button></header>
    <div id="panel-content" class="panel-content"></div>
  </section>`;
  const find=selector=>root.querySelector(selector);
  const panel=find('#panel');
  const course=find('#ioop2-course');
  const content=find('#panel-content');
  const save=ctx.store.data.ioop2;
  const status=id=>lessonStatus(save,id,allLessons);
  const finished=id=>Boolean(save.lessons[id] || save.bosses[id]);
  const countFinished=()=>allLessons.filter(item=>finished(item.id)).length;
  const say=ctx.announce;
  const persist=ctx.persist;
  let activeSession;
  let nextAction;
  const hideDefinition=mountGlossaryTooltip(panel);
  ctx.cleanup(()=>{ cleanPanel(); hideDefinition(); });
  updateCourse();

  function route(path) {
    ctx.remember(path==='course'?'ioop2':'ioop2/'+path);
  }

  function restoreRoute() {
    const [section,id] = ctx.parts;
    if (section === 'continuous') {
      startContinuous(id);
    } else if (section === 'lesson' && byId.has(id)) {
      startLesson(id);
    } else if (section === 'boss' && /^(?:boss-[1-9]|final)$/.test(id)) {
      startBoss(id);
    } else if (section === 'formative') {
      openFormative(formativeById.get(id));
    } else if (section==='revision' && exerciseIndex.has(id)) {
      startReview([id]);
    } else if (pageViews.has(section)) {
      open(section);
    } else if (section==='lab') {
      showPanel('IOOP2','Java Lab');
      showLab({...ctx, root:content});
    }
  }

  function nextObjective() {
    for (const { week } of weeks) {
      const lesson = curriculum.inWeek(week).find(item => !finished(item.id));
      if (lesson) return lesson;
      const id = 'boss-' + week;
      if (!finished(id)) return { id, title: challengeName(week), week };
    }
    if (!finished('final')) return { id: 'final', title: 'Final assessment', week: 9 };
    return null;
  }

  function updateCourse() {
    const active = nextObjective();
    const next = find('#next-checkpoint');
    const resume = active && byId.has(active.id) ? inProgressDraft(active) : undefined;
    next.hidden = !active;
    next.title = active?.title ?? '';
    find('#next-checkpoint-label').textContent = resume ? 'Resume lesson' : 'Next checkpoint';
    const position = find('#resume-position');
    position.hidden = !resume;
    position.textContent = resume ? `Question ${resume.step + 1} of ${active.exercises.length}` : '';
    if (resume) next.setAttribute('aria-describedby', position.id);
    else next.removeAttribute('aria-describedby');
    const done = countFinished();
    find('#course-progress').textContent = `${done} / ${allLessons.length} lessons complete`;
    const meter = find('#course-meter');
    meter.max = allLessons.length;
    meter.value = done;
    const continuous = nextContinuousLesson();
    const continuousStarted = continuous && (continuous !== allLessons[0] || inProgressDraft(continuous));
    find('#continuous-course').textContent = !continuous ? 'Review continuous course' :
      continuousStarted ? 'Resume continuous course' : 'Start continuous course';
    const beginner = nextBeginner();
    const beginnerButton = find('#beginner-checkpoint');
    beginnerButton.textContent = beginner?.id === beginnerLessons[0].id ? 'Start from zero' :
      beginner ? 'Continue basics' : 'Review basics';
    const sections = [{ week: 0, topic: 'Java from zero' }, ...weeks].map(({ week, topic }) => {
      const checkpoints = curriculum.inWeek(week).map((lesson, index) => ({
        ...checkpoint(lesson.id, lesson.title, String(index + 1).padStart(2, '0')),
        resume: Boolean(inProgressDraft(lesson)),
      }));
      if (week) checkpoints.push(checkpoint('boss-' + week, challengeName(week), '↓'));
      if (week === weeks.length) checkpoints.push(checkpoint('final', 'Final assessment', '↓'));
      return { week, topic, checkpoints };
    });
    updateMap(find('#course-route'), sections, active?.id);
  }

  function nextBeginner() {
    return beginnerLessons.find(lesson => !finished(lesson.id));
  }

  function nextContinuousLesson() {
    return allLessons.find(lesson => !finished(lesson.id));
  }

  function showPanel(label,title,learning=false) {
    hideDefinition();
    panel.classList.toggle('learning',learning);
    const wasHidden=panel.hidden;
    course.hidden=true;
    panel.hidden=false;
    if (wasHidden) ctx.play('open');
    find('#panel-label').textContent=label;
    find('#panel-title').textContent=title;
    find('#panel-title').focus({preventScroll:true});
    panel.scrollTop=0;
    window.scrollTo({top:0,behavior:'instant'});
  }

  function cleanPanel() {
    activeSession?.dispose();
    activeSession=undefined;
    nextAction=undefined;
  }

  function closePanel() {
    ctx.play('close');
    ctx.go('ioop2');
  }

  const pageViews = new Set(['revision', 'library', 'glossary', 'exam']);

  function open(view) {
    const pages = {
      revision: ['Study tools', 'Revision', revisionMarkup],
      library: ['Study tools', 'Java reference', libraryMarkup],
      glossary: ['Study tools', 'Java glossary', glossaryMarkup],
      exam: ['Examination', 'Practice examinations', examMarkup],
    };
    const page = pages[view];
    if (!page) return;
    cleanPanel();
    showPanel(page[0], page[1]);
    content.innerHTML = page[2]();
    route(view);
    if (view === 'library') bindLibrary();
    if (view === 'glossary') bindGlossary(content);
    if (view === 'exam') {
      content.querySelector('form').onsubmit = setupExam;
      const resume=content.querySelector('[data-resume-exam]');
      if (resume) resume.onclick=()=>beginAssessment('exam','IOOP2 examination');
    }
  }

  function startContinuous(id) {
    const lesson = byId.get(id) ?? nextContinuousLesson() ?? allLessons[0];
    startLesson(lesson.id, true);
  }

  function startLesson(id, continuous = false) {
    const lesson = byId.get(id);
    if (!lesson) return;
    cleanPanel();
    route((continuous ? 'continuous/' : 'lesson/') + id);
    const beginner = lesson.week === 0;
    if (beginner) find('[data-week="0"]').open = true;
    const draft = save.drafts[id];
    const position = allLessons.indexOf(lesson) + 1;
    const reviewing = continuous && finished(id);
    const next = continuous && allLessons.slice(position).find(item => reviewing || !finished(item.id));
    const kind = continuous ? `Continuous course · Lesson ${position} of ${allLessons.length}` :
      `${beginner ? 'Java from zero' : 'Week ' + lesson.week} · Lesson ${Number(id.split('-')[1])}`;
    activeSession = launchLearning({
      lesson, questions: lesson.exercises, kind,
      title: lesson.title, draft,
      finishLabel: continuous ? (next ? 'Next lesson' : reviewing ? 'Finish review' : 'Finish course') : undefined,
      ui: sessionTools({
        draft: data => {
          save.drafts[id] = data;
          persist();
        },
        finish: summary => {
          delete save.drafts[id];
          completeLesson(save, id, summary);
          ctx.save({study:true});
          ctx.play('lesson');
          if (!continuous) {
            complete(summary, 'Lesson complete', lesson.concepts.join(' · '), (beginner && nextBeginner()) || nextObjective());
            return;
          }
          updateCourse();
          if (next) startLesson(next.id, true);
          else {
            cleanPanel();
            route('course');
            showPanel('Continuous course', reviewing ? 'Review complete' : 'Course complete');
            content.innerHTML = `<p class="intro">${countFinished()} of ${allLessons.length} lessons complete.</p>
              <button class="button primary" data-action="close">Back to course</button>`;
          }
        },
      }),
    });
  }

  function inProgressDraft(lesson) {
    const draft = save.drafts[lesson.id];
    return draft?.step >= 0 && draft.step<lesson.exercises.length ? draft : undefined;
  }

  function startBoss(id) {
    const final=id==='final';
    const week=Number(id.slice(-1));
    const name=final?'Final assessment':challengeName(week);
    cleanPanel();
    showPanel(final?'IOOP2':`Week ${week}`,name);
    content.innerHTML=`<p class="intro">Score at least 70% to pass. Use guided practice for hints or take an assessment with marking at the end.</p>
      <form class="stack"><label class="field">Timer<select name="seconds"><option value="0">Untimed</option><option value="600">10 minutes</option>
        <option value="1500">25 minutes</option><option value="2700">45 minutes</option></select></label>
        <div class="grid-actions"><button class="button primary" type="button" id="boss-guided">Guided practice</button>
        <button class="button" type="submit" id="boss-exam">${save.assessment?.key===id?'Resume assessment':'Exam conditions'}</button></div></form>`;
    const pool=()=>final
      ? weeks.flatMap(({week})=>[...cumulative(curriculum.inWeek(week),1),...sample(curriculum.challengeBank[week],2)])
      : [...cumulative(curriculum.inWeek(week),6),...curriculum.challengeBank[week]];
    function finish(summary) {
      const passed=completeBoss(save,id,summary);
      ctx.save({study:true});
      ctx.play(passed?'lesson':'over');
      complete(summary,passed?'Assessment passed':'Assessment results',passed?'Your result has been added to your progress.':
        'Review your corrections before another attempt.',passed?nextObjective():{id,button:'Retry assessment'},true);
    }
    content.querySelector('#boss-guided').onclick=()=>{
      cleanPanel();
      activeSession=launchLearning({questions:pool(),kind:final?'Cumulative assessment':`Week ${week} assessment`,title:name,
        ui:sessionTools({finish})});
    };
    content.querySelector('form').onsubmit=event=>{
      event.preventDefault();
      beginAssessment(id,name,pool(),Number(new FormData(event.target).get('seconds')),finish);
    };
    route('boss/'+id);
  }

  function openFormative(quiz) {
    cleanPanel();
    if (!quiz) {
      showPanel('IOOP2', 'Formative quizzes');
      content.innerHTML = formativeListMarkup(formativeQuizzes);
      route('formative');
      return;
    }
    const key = 'formative-' + quiz.id;
    const title = quiz.title + ' · ' + quiz.topic;
    showPanel('Week ' + quiz.week, title);
    content.innerHTML = formativeIntroMarkup(quiz, save.assessment?.key === key);
    content.querySelector('[data-formative-start]').onclick = start;
    route('formative/' + quiz.id);

    function start() {
      beginAssessment(key, title, quiz.questions, 0, summary => {
        cleanPanel();
        ctx.save({ study: true });
        showPanel(quiz.title, quiz.title + ' results', true);
        showFormativeResults(content, quiz, summary, start);
        for (const review of content.querySelectorAll('.formative-review')) markGlossaryTerms(review);
      });
    }
  }

  function beginAssessment(key,title,questions,seconds,finish) {
    const previous=save.assessment;
    const fixedQuiz = key.startsWith('formative-') ? formativeById.get(key.slice('formative-'.length)) : undefined;
    const resume=previous?.key===key && Array.isArray(previous.questions) && previous.questions.length>0 && previous.questions.length<=110 &&
      (!fixedQuiz || previous.questions.length===fixedQuiz.questions.length &&
        fixedQuiz.questions.every((question,index)=>question.id===previous.questions[index]));
    let draft=resume?previous:null;
    if (draft) {
      questions=draft.questions.map(id=>exerciseIndex.get(id)?.exercise);
      if (questions.some(item=>!item)) { say('This saved assessment uses questions that are no longer available.'); return; }
      draft.position=Number.isInteger(draft.position)?draft.position:0;
      draft.answers=questions.map((_,i)=>Array.isArray(draft.answers)?draft.answers[i]??null:null);
      draft.flags=questions.map((_,i)=>draft.flags?.[i]===true);
      draft.deadline=Number.isFinite(draft.deadline)&&draft.deadline>=0?draft.deadline:0;
    }
    if (!draft && previous && (!fixedQuiz || previous.key!==key)) {
      const confirm=document.createElement('dialog');
      confirm.className='paper';
      confirm.innerHTML='<form method="dialog" class="stack"><h2>Replace the unfinished assessment?</h2><p>You can cancel and resume the saved assessment instead.</p><div class="row"><button class="button" value="cancel">Cancel</button><button class="button primary" value="replace">Replace assessment</button></div></form>';
      content.append(confirm);
      confirm.onclose=()=>{
        const replace=confirm.returnValue==='replace';
        confirm.remove();
        if (replace && ctx.current()) launch();
      };
      confirm.showModal();
      return;
    }
    launch();

    function launch() {
      if (!draft) {
        if (!questions?.length) { say('No questions are available for this assessment.'); return; }
        draft=assessmentDraft(key,questions,seconds);
      }
      cleanPanel();
      save.assessment=draft;
      persist();
      showPanel('Assessment',title,true);
      const answer=sessionTools({}).onAnswer;
      activeSession=mountAssessment(content,questions,draft,{
        persist,onAnswer:answer,onFinish:summary=>{
          save.assessment=null;
          if (finish) { finish(summary); return; }
          if (key!=='exam') {
            const passed=completeBoss(save,key,summary);
            ctx.save({study:true});
            complete(summary,passed?'Assessment passed':'Assessment results','Review the marking below.',null,true);
            return;
          }
          save.exams=[...save.exams,{score:summary.score,total:summary.total,at:Date.now()}].slice(-50);
          ctx.save({study:true});
          ctx.play('lesson');
          complete(summary,'Examination results','Use the feedback below to revisit any difficult concepts.',null,true);
        },
      });
    }
  }

  function bookChanged(id) {
    const index = save.bookmarks.indexOf(id);
    if (index >= 0) save.bookmarks.splice(index, 1);
    else save.bookmarks.push(id);
    persist();
    return index < 0;
  }

  function sessionTools({ draft = () => {}, finish, mode = 'study' }) {
    return {
      show: (label, title) => showPanel(label, title, true), content, save: draft, finish,
      sound: name => ctx.play(feedbackSounds[name] ?? name),
      bookmarked: id => save.bookmarks.includes(id), bookmark: bookChanged,
      onAnswer(exercise,correct,first,given) {
        recordJavaAnswer(ctx,exercise,exerciseIndex.get(exercise.id)?.lesson,correct,first,given,mode==='revision');
      },
    };
  }

  function complete(summary, title, description, next, showAccuracy = false) {
    cleanPanel();
    showPanel('Session results', title, true);
    updateCourse();
    const missed = summary.results.filter(item => !item.correct || item.tries > 1)
      .flatMap(result => {
        const entry = exerciseIndex.get(result.id);
        return entry ? [{ ...entry, result }] : [];
      });
    const rows = missed.length ? `<details class="worked-example"><summary>Review ${missed.length} ${missed.length === 1 ? 'question' : 'questions'}</summary>
      ${missed.map(({ exercise, lesson, result }) => {
        const prose = javaProseRenderer(exercise.code, lesson.example.code);
        return `<article class="tile answer-review">
        <strong>${prose(exercise.prompt)}</strong>
        ${!result.correct ? `<div><span>Your answer</span><pre>${escape(formatAnswer(exercise, result.answer ?? null))}</pre></div>` : ''}
        <div><span>Correct answer</span><pre>${escape(formatAnswer(exercise))}</pre></div>
        <p>${prose(exercise.explanation)}</p>
        <small>${escape(lesson.title)} · ${escape(lesson.source)}</small>
        <button class="button compact" data-review="${exercise.id}">Practise this question</button>
        </article>`;
      }).join('')}</details>` : '';
    const groups = new Map();
    for (const result of summary.results) {
      const concepts = exerciseIndex.get(result.id)?.lesson.concepts ?? [];
      for (const concept of concepts) {
        const counts = groups.get(concept) ?? [0, 0];
        counts[1]++;
        if (result.correct) counts[0]++;
        groups.set(concept, counts);
      }
    }
    const accuracy = showAccuracy ? `<details class="worked-example"><summary>Accuracy by concept</summary><div class="rows">
      ${[...groups].map(([name, [correct, total]]) => `<div class="row"><span>${escape(name)}</span><em>${correct} / ${total}</em></div>`).join('')}</div></details>` : '';
    content.innerHTML = `<p class="intro">${escape(description)}</p>` + resultsMarkup(summary, next && (next.button ?? 'Next checkpoint'), accuracy + rows);
    for (const answer of content.querySelectorAll('.answer-review')) markGlossaryTerms(answer);
    nextAction = next && (() => goTo(next.id));
  }

  function goTo(id) {
    if (byId.has(id)) startLesson(id);
    else startBoss(id);
  }

  function checkpoint(id, title, number) {
    const state = status(id);
    const label = { available: 'Available', completed: 'Complete', perfect: 'Complete', revision: 'Review due' }[state];
    return { id, title, number, state, label };
  }

  function libraryMarkup() {
    return `
      <label class="field" for="reference-query"><span>Find a Java concept</span><input id="reference-query" type="search" placeholder="Try overriding, locking or wildcards"></label>
      <div class="panel-actions"><button class="button" data-action="revision">Revision</button><button class="button" data-action="close">Course route</button></div>
      <div id="reference-results" class="rows"></div>`;
  }

  function bindLibrary() {
    const input = content.querySelector('#reference-query');
    const results = content.querySelector('#reference-results');
    const referenceProse = javaProseRenderer();
    function draw() {
      const terms = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const comparisons = referenceComparisons.filter(item => terms.every(term =>
        [item.title, item.summary, ...item.rows.flat()].join(' ').toLowerCase().includes(term)));
      const comparisonMarkup = comparisons.map(item => `<details class="worked-example"><summary>${escape(item.title)}</summary>
        <p>${referenceProse(item.summary)}</p><div class="table-scroll"><table><thead><tr>${item.headers.map(cell => `<th scope="col">${referenceProse(cell)}</th>`).join('')}</tr></thead>
        <tbody>${item.rows.map(row => `<tr><th scope="row">${referenceProse(row[0])}</th>${row.slice(1).map(cell => `<td>${referenceProse(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="muted">Related checkpoints · ${item.lessons.map(id => escape(byId.get(id)?.title ?? id)).join(' · ')}</p></details>`).join('');
      const matches = allLessons.filter(lesson => {
        const text = [lesson.title, lesson.objective, ...lesson.concepts, ...lesson.walkthrough, ...lesson.steps, lesson.practiceDetail].join(' ').toLowerCase();
        return terms.every(term => text.includes(term));
      });
      const lessonMarkup = matches.map(lesson => {
        const prose = javaProseRenderer(lesson.example.code);
        return `<details class="worked-example"><summary>${escape(lesson.title)} · ${lesson.week ? 'W' + lesson.week : 'Basics'}</summary>
          <p><strong>${prose(lesson.concepts.join(' · '))}</strong></p>
          ${walkthroughMarkup(lesson, prose)}
          <pre class="q-code">${escape(lesson.example.code)}</pre><p>${prose(lesson.example.note)}</p>
          ${lesson.practiceDetail ? `<p><strong>In practice</strong> ${prose(lesson.practiceDetail)}</p>` : ''}
          ${conceptNotesMarkup(lesson, prose)}
          <small class="muted">${escape(lesson.source)}</small>
          <div class="panel-actions"><button class="button compact" data-review="${lesson.exercises[0].id}">Practise</button>
          <button class="button compact" data-checkpoint="${lesson.id}">Go to checkpoint</button></div>
        </details>`;
      }).join('');
      results.innerHTML = comparisonMarkup + lessonMarkup || '<p class="muted">No matching concepts.</p>';
    }
    input.oninput = draw;
    draw();
  }

  function revisionMarkup() {
    const due = dueReviews(save).filter(item => exerciseIndex.has(item.id));
    const missed = Object.entries(save.review).filter(([id, item]) => exerciseIndex.has(id) && item.misses).sort((a, b) => b[1].misses - a[1].misses);
    const bookmarks = save.bookmarks.filter(id => exerciseIndex.has(id));
    const row = id => {
      const { exercise, lesson } = exerciseIndex.get(id);
      const prose = javaProseRenderer(exercise.code, lesson.example.code);
      const section = lesson.week ? 'Week ' + lesson.week : 'Java from zero';
      return `<button class="row" data-review="${id}"><span><strong>${prose(exercise.prompt)}</strong><small>${section} · ${escape(lesson.title)}</small></span><em>Practise</em></button>`;
    };
    const list = (label, ids, empty) => `<details class="week-info" ${ids.length ? 'open' : ''}><summary>${label} · ${ids.length}</summary>
      <div class="rows">${ids.map(row).join('') || '<p class="muted">' + empty + '</p>'}</div></details>`;
    return `<div class="grid-actions">
      <button class="button primary" data-action="mixed-review">Mixed practice</button><button class="button" data-action="library">Search Java reference</button>
      ${due.length ? '<button class="button" data-action="due-review">Start due revision</button>' : ''}
      ${missed.length ? '<button class="button" data-action="weak-review">Practise weakest concepts</button>' : ''}
      </div>
      ${list('Due now', due.map(item => item.id), 'No scheduled questions are due.')}
      ${list('Earlier mistakes', missed.map(([id]) => id), 'Questions you miss will appear here.')}
      ${list('Bookmarks', bookmarks, 'Bookmark questions while you study to revisit them here.')}`;
  }

  function startReview(ids) {
    const questions = ids.map(id => exerciseIndex.get(id)?.exercise).filter(Boolean);
    if (!questions.length) return;
    cleanPanel();
    activeSession = launchLearning({ questions, kind: 'Revision', title: 'Practice questions',
      ui: sessionTools({ mode: 'revision', finish: summary => {
        if (summary.score) save.stats.reviews++;
        persist();
        complete(summary, 'Revision complete', 'Future practice is scheduled according to your answers.');
      } }),
    });
  }

  function examMarkup() {
    return `<p class="intro">Original IOOP2 practice. You will see scores and explanations after you finish.</p>
      <div class="panel-actions">${link('Formative quizzes','ioop2/formative','secondary')}</div>
      ${save.assessment?.key==='exam'?'<div class="panel-actions"><button class="button primary" data-resume-exam>Resume saved assessment</button></div>':''}
      <form>
        <div class="settings-grid">
          <label class="field" for="exam-scope">Source<select id="exam-scope" name="scope">
            <option value="weeks">Selected weeks</option><option value="all">Entire course</option><option value="weak">Previously incorrect</option>
            <option value="weakest">Weakest concepts</option><option value="mixed">Mixed practice</option></select></label>
          <label class="field" for="exam-count">Questions<select id="exam-count" name="count">
            ${[10,25,50,100].map(count => `<option>${count}</option>`).join('')}</select></label>
          <label class="field" for="exam-time">Timer<select id="exam-time" name="seconds">
            <option value="0">Untimed</option><option value="600">10 minutes</option><option value="1500">25 minutes</option><option value="2700">45 minutes</option></select></label>
        </div>
        <fieldset class="settings-grid"><legend>Weeks</legend>${weeks.map(({ topic, week }) => `<label><input type="checkbox" name="week" value="${week}" ${week === 1 ? 'checked' : ''}> ${week} · ${topic}</label>`).join('')}</fieldset>
        <div class="panel-actions"><button class="button primary" type="submit">Start examination <span aria-hidden="true">→</span></button></div>
      </form>`;
  }

  function setupExam(event) {
    event.preventDefault();
    const fields = new FormData(event.target);
    const scope = fields.get('scope');
    const count = Number(fields.get('count'));
    const selected = fields.getAll('week').map(Number);
    const weak = Object.entries(save.review).filter(([id, value]) => exerciseIndex.get(id)?.lesson.week > 0 && value.misses);
    const weakness = new Set(weak.sort((a,b) => b[1].misses - a[1].misses).slice(0, 12).flatMap(([id]) => exerciseIndex.get(id).lesson.concepts));
    const source = scope === 'weak' ? weak.map(([id]) => exerciseIndex.get(id).exercise) : lessons
      .filter(lesson => scope === 'weeks' ? selected.includes(lesson.week) :
        scope === 'weakest' ? lesson.concepts.some(concept => weakness.has(concept)) : true)
      .flatMap(lesson => lesson.exercises);
    const questions = sample(source, count);
    if (!questions.length) { say('No questions match that selection.'); return; }
    beginAssessment('exam','IOOP2 examination',questions,Number(fields.get('seconds')));
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const { action, checkpoint, review } = button.dataset;
    if (!(action || checkpoint || review)) return;
    if (checkpoint) goTo(checkpoint);
    if (review) startReview([review]);
    if (pageViews.has(action)) open(action);
    if (action === 'next-checkpoint') {
      const next = nextObjective();
      if (next) goTo(next.id);
    }
    if (action === 'beginner-checkpoint') goTo((nextBeginner() ?? beginnerLessons[0]).id);
    if (action === 'continuous-course') startContinuous();
    if (action === 'close') closePanel();
    if (action === 'next') nextAction?.();
    if (action === 'mixed-review') startReview(sample(lessons.flatMap(lesson => lesson.exercises), 6).map(item => item.id));
    if (action === 'due-review') startReview(dueReviews(save).slice(0, 8).map(item => item.id));
    if (action === 'weak-review') startReview(Object.entries(save.review).sort((a,b) => b[1].misses - a[1].misses).slice(0,8).map(([id]) => id));
  });
  restoreRoute();
}

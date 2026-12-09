import { button, escape } from '../../shared/ui.js';

export function sessionRules(session, lookup) {
  if (session.mode === 'mock' && !session.complete) return [];

  const rules = new Map();
  for (const id of session.ids) {
    const reply = session.replies[id];
    if (!reply || (!reply.checked && reply.first === undefined)) continue;
    const question = lookup.get(id);
    if (!question) continue;

    const rule = question.rule || question.notes?.[0] || question.explanation;
    const key = rule.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!rules.has(key)) rules.set(key, { rule, topic: question.topic, lessonId: question.lessonId });
  }
  return [...rules.values()];
}

export function rulesMarkup(session, lookup) {
  const rules = sessionRules(session, lookup);
  if (!rules.length) return '';
  return `<details class="card cram-rules"><summary>Quick Rules · ${rules.length}</summary>
    <ul>${rules.map(({ rule, topic, lessonId }) => `<li><p>${escape(rule)}</p>
      ${button('Practice ' + topic, 'small', `data-rule-lesson="${escape(lessonId)}"`)}</li>`).join('')}</ul></details>`;
}

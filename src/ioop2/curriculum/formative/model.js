export function formativeQuestion(id, lessonId, type, prompt, options, answer, explanation, feedback, extra = {}) {
  return { id: 'formative-' + id, lessonId, type, prompt, options, answer, explanation, feedback,
    hint: 'Think through each option before submitting.', ...extra };
}

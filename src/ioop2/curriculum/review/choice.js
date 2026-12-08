export function review(lesson,prompt,options,answer,hint,explanation) {
  return {id:lesson+'-extra-mcq',type:'single',prompt,options,answer,hint,explanation};
}

const validIndex = (index,total) => Number.isInteger(index) && index>=0 && index<total;

const scalarAnswer=value=>value===null || typeof value==='string' || typeof value==='boolean' || Number.isInteger(value);
const cleanAnswer=value=>scalarAnswer(value)?value:Array.isArray(value)&&value.every(scalarAnswer)?value:null;

function response(raw) {
  return {
    answer:cleanAnswer(raw?.answer),
    tries:Number.isSafeInteger(raw?.tries) && raw.tries>0 ? raw.tries : 0,
    hint:Number.isInteger(raw?.hint) && raw.hint>=0 && raw.hint<=3 ? raw.hint : 0,
    accepted:raw?.accepted===true,
    skipped:raw?.skipped===true,
  };
}

export function learningDraft(questions,draft) {
  const responses=Object.fromEntries(questions.map(({id})=>[id,response(draft?.responses?.[id])]));
  const step=validIndex(draft?.step,questions.length)?draft.step:0;
  if (draft && !draft.responses && validIndex(draft.step,questions.length)) {
    for (const [index,question] of questions.slice(0,step).entries()) {
      const previous=draft.results?.[index];
      if (previous?.id===question.id) responses[question.id]=response({
        answer:previous.answer,tries:previous.tries,accepted:previous.correct,hint:previous.revealed?3:0,
      });
    }
    responses[questions[step].id]=response(draft);
  }
  return {step,responses};
}

export function summarizeLearning(questions,responses) {
  const results=questions.map(({id})=>{
    const {accepted,tries,hint,answer,skipped}=responses[id];
    return {id,correct:accepted,first:accepted&&tries===1&&hint<3,
      answer,revealed:hint===3,tries,skipped:skipped&&!accepted&&hint!==3};
  });
  return {
    total:results.length,results,score:results.filter(item=>item.correct).length,
    firstCorrect:results.filter(item=>item.first).length,revealed:results.filter(item=>item.revealed).length,
    attempts:results.reduce((count,item)=>count+item.tries,0),
  };
}

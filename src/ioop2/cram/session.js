import { correctChoice } from './adapt.js';

export function createCramSession(mode,questions,seconds=0,now=Date.now()) {
  return {mode, ids:questions.map(item=>item.id), position:0, replies:{}, selection:[],
    deadline:seconds>0?now+seconds*1000:0, complete:false, review:false};
}

export function submitCram(session,question,selection=session.selection) {
  if (!session.ids.includes(question.id) || session.complete || !Array.isArray(selection) || !selection.length ||
      (!question.multi && selection.length!==1) ||
      !selection.every(index=>Number.isInteger(index)&&index>=0&&index<question.options.length) ||
      new Set(selection).size!==selection.length) return;
  const previous=session.replies[question.id];
  if (previous?.checked && session.mode!=='mock') return previous;
  const correct=correctChoice(question,selection);
  const reply={answer:[...selection],checked:true,correct,first:previous?.first??correct};
  session.replies[question.id]=reply;
  return reply;
}

export function moveCram(session,position) {
  if (!Number.isInteger(position) || position<0 || position>=session.ids.length) return false;
  session.position=position;
  session.selection=[...(session.replies[session.ids[position]]?.answer??[])];
  return true;
}

export function cramScore(session) {
  const replies=session.ids.map(id=>session.replies[id]).filter(reply=>reply?.checked);
  const correct=replies.filter(reply=>reply.correct).length;
  const first=replies.filter(reply=>reply.first).length;
  return {correct,first,answered:replies.length,remaining:session.ids.length-replies.length,total:session.ids.length};
}

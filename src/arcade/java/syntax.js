import { round } from './round.js';
import { syntaxQuestion } from './syntax-bank.js';

export function mount(root,ctx,id) {
  return round(root,ctx,id,syntaxQuestion,{total:Infinity});
}

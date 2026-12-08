import { foundations } from './foundations.js';
import { design } from './design.js';

export const reviewQuestions=Object.fromEntries([...foundations,...design].map(item=>[item.id.replace('-extra-mcq',''),item]));

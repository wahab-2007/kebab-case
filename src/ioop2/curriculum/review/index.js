import { foundations } from './foundations.js';
import { design } from './design.js';
import { advanced } from './advanced.js';

export const reviewQuestions=Object.fromEntries([...foundations,...design,...advanced].map(item=>[item.id.replace('-extra-mcq',''),item]));

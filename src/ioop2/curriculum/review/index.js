import { foundations } from './foundations.js';

export const reviewQuestions=Object.fromEntries(foundations.map(item=>[item.id.replace('-extra-mcq',''),item]));

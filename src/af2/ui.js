import { link as sharedLink } from '../shared/ui.js';
export * from '../shared/ui.js';

export function link(label, route, type, arrow) {
  return sharedLink(label,route==='home'?'af2':`af2/${route}`,type,arrow);
}

export const escape = (value = '') => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

const symbols = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/>',
  book: '<path d="M12 21V6M3 5c4-1 7 0 9 2 2-2 5-3 9-2v14c-4-1-7 0-9 2-2-2-5-3-9-2z"/>',
  game: '<path d="M7 7h10a4 4 0 0 1 4 3l1 6a3 3 0 0 1-5 2l-2-2H9l-2 2a3 3 0 0 1-5-2l1-6a4 4 0 0 1 4-3Z"/><path d="M8 10v5m-2.5-2.5h5m6-1h.1m2 2h.1"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5m-18 4 9 5 9-5"/>',
  lab: '<path d="M9 3h6m-5 0v7L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3M7 16h10m-6 2h.1"/>',
  exam: '<path d="M7 4H5v17h14V4h-2M9 2h6v5H9zm0 10h6m-6 4h4"/>',
  award: '<path d="M12 3c1-2 4 0 4 2 3-1 5 2 3 4 3 1 3 5 0 6 0 3-3 5-5 3-1 3-5 3-6 0-3 1-5-1-4-4-3-1-3-4 0-6-1-3 2-5 4-4 0-2 3-3 4-1z"/><path d="m9 12 2 2 4-5"/>',
  settings: '<path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="9" cy="18" r="2" fill="currentColor"/>',
  flame: '<path d="M12 22c5 0 7-4 7-7s-2-5-3-6c0 3-2 3-2 3 1-4-2-8-4-10 0 4-2 5-3 7-2 2-2 4-2 6 0 4 3 7 7 7Z"/><path d="M12 22c-4-2-2-6 0-8 2 2 4 6 0 8Z"/>',
  volume: '<path d="M3 9v6h4l4 4V5L7 9Zm12 0a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>',
  mute: '<path d="M3 9v6h4l4 4V5L7 9zm12 0 6 6m0-6-6 6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6 6-6-6 6-6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  star: '<path d="M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  sparkle: '<path d="M12 2c-1 6-4 9-10 10 6 1 9 4 10 10 1-6 4-9 10-10-6-1-9-4-10-10Z"/>',
  cup: '<path d="M4 8h13v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zm13 1h2a2 2 0 0 1 0 4h-2M3 21h17m-12-17 1-2m4 2 1-2"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-12h-8z"/>',
  sprout: '<path d="M12 21v-8C12 5 17 3 21 3c0 7-3 10-9 10C6 13 3 10 3 5c5 0 9 3 9 8"/>',
  moon: '<path d="M20 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12Z"/><path d="M17 3v6m-3-3h6"/>',
  heart: '<path d="M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6Z"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
};

export function icon(name, size = 20) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${symbols[name] ?? symbols.sparkle}</svg>`;
}

export function button(label, type = '', extra = '') {
  return `<button type="button" class="button ${type}" ${extra}>${escape(label)}</button>`;
}

export function link(label, route, type = 'primary', arrow = true) {
  return `<a class="button ${type}" href="#${escape(route)}">${escape(label)}${arrow ? icon('arrow',17) : ''}</a>`;
}

export function header(title, detail = '', label = '') {
  return `<header class="page-heading">${label ? `<p class="eyebrow">${escape(label)}</p>` : ''}<h1 tabindex="-1">${escape(title)}</h1>${detail ? `<p>${escape(detail)}</p>` : ''}</header>`;
}

export function meter(amount, maximum, label) {
  const value = Math.min(maximum,Math.max(0,amount));
  return `<progress value="${value}" max="${maximum}" aria-label="${escape(label)}"></progress>`;
}

export function download(name,text,type = 'text/plain') {
  const object = URL.createObjectURL(new Blob([text],{type}));
  const link = document.createElement('a');
  link.href = object;
  link.download = name;
  link.click();
  setTimeout(()=> URL.revokeObjectURL(object),1000);
}

import { tokenizeJava } from './grading.js';

const keywords = new Set((
  'abstract assert break byte case catch char class const continue default do double else enum extends final ' +
  'finally float for goto if implements import instanceof int interface long native new non-sealed package ' +
  'permits private protected public record return sealed short static strictfp super switch synchronized this ' +
  'throw throws transient try var void volatile while yield boolean'
).split(' '));

function colour(token, trailing) {
  if (token.startsWith('//') || token.startsWith('/*')) return 'comment';
  if (token.startsWith('"') || token.startsWith("'")) return 'literal';
  if (/^(?:\d|\.\d)/.test(token)) return 'number';
  if (['true', 'false', 'null'].includes(token)) return 'constant';
  if (keywords.has(token)) return 'keyword';
  if (/^[A-Z][$\w]*$/.test(token)) return 'type';
  if (/^[$_\p{ID_Start}]/u.test(token) && trailing.startsWith('(')) return 'method';
  return '';
}

export function appendJava(node, source, match = []) {
  const tokens = tokenizeJava(source);
  let offset = 0;
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    let trailing = index + 1;
    while (trailing < tokens.length && /^\s+$/.test(tokens[trailing])) trailing++;
    const tint = colour(token, tokens[trailing] ?? '');
    const bracket = match.includes(offset);
    if (tint || bracket) {
      const span = document.createElement('span');
      if (tint) span.className = `q-token-${tint}`;
      if (bracket) span.classList.add('q-bracket-match');
      span.textContent = token;
      node.append(span);
    } else {
      node.append(token);
    }
    offset += token.length;
  }
  return node;
}

function lineNumbers(value) {
  return value.split('\n').map((_, index) => index + 1).join('\n');
}

export function createCodeSnippet({ title, code }) {
  const snippet = document.createElement('div');
  snippet.className = 'stack';
  const caption = document.createElement('p');
  caption.textContent = title;
  snippet.append(caption, createCodeBlock(code));
  return snippet;
}

export function createCodeBlock(source, { numbers = true } = {}) {
  const box = document.createElement('div');
  box.className = 'q-code';
  if (numbers) {
    const gutter = document.createElement('pre');
    gutter.className = 'q-gutter';
    gutter.setAttribute('aria-hidden', 'true');
    gutter.textContent = lineNumbers(source);
    box.append(gutter);
  }
  const block = document.createElement('pre');
  block.tabIndex = 0;
  const syntax = document.createElement('code');
  appendJava(syntax, source);
  block.append(syntax);
  box.append(block);
  return box;
}

export function matchingBrackets(source, caret) {
  const pairs={'(':')','[':']','{':'}'};
  const stack=[];
  const matches=new Map();
  let offset=0;
  for (const token of tokenizeJava(source)) {
    if (Object.hasOwn(pairs,token)) stack.push([token,offset]);
    else if (token===')' || token===']' || token==='}') {
      const open=stack.pop();
      if (open && pairs[open[0]]===token) {
        matches.set(open[1],offset);
        matches.set(offset,open[1]);
      } else stack.length=0;
    }
    offset+=token.length;
  }
  const nearest=matches.has(caret-1)?caret-1:caret;
  return matches.has(nearest)?[nearest,matches.get(nearest)]:[];
}

export function createCodeEditor({ value, starter=value, onInput, label = 'Edit Java code' }) {
  const widget = document.createElement('div');
  widget.className = 'q-editor';
  const box = document.createElement('div');
  box.className = 'q-code';
  const gutter = document.createElement('pre');
  gutter.className = 'q-gutter';
  gutter.setAttribute('aria-hidden', 'true');
  const surface = document.createElement('div');
  surface.className = 'q-editor-surface';
  const preview = document.createElement('pre');
  preview.setAttribute('aria-hidden', 'true');
  const textarea = document.createElement('textarea');
  textarea.setAttribute('aria-label', label);
  textarea.wrap = 'off';
  textarea.autocomplete = 'off';
  textarea.autocapitalize = 'off';
  textarea.spellcheck = false;
  textarea.value = value;
  textarea.rows = Math.min(16, Math.max(5, value.split('\n').length + 1));

  function syncScroll() {
    gutter.scrollTop = textarea.scrollTop;
    preview.scrollTop = textarea.scrollTop;
    preview.scrollLeft = textarea.scrollLeft;
  }

  let tabIndents=false;

  function render() {
    gutter.textContent = lineNumbers(textarea.value) + '\n';
    preview.replaceChildren();
    appendJava(preview, textarea.value + '\n', matchingBrackets(textarea.value,textarea.selectionStart));
    syncScroll();
  }

  textarea.addEventListener('scroll', syncScroll, { passive: true });
  textarea.addEventListener('click',render);
  textarea.addEventListener('keyup',render);
  textarea.addEventListener('input', () => {
    render();
    onInput(textarea.value);
  });
  // Use native insertion where available so the editor's undo remains intact.
  function insert(text) {
    textarea.focus();
    if (!document.execCommand?.('insertText', false, text)) {
      textarea.setRangeText(text, textarea.selectionStart, textarea.selectionEnd, 'end');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  textarea.addEventListener('keydown', event => {
    if (event.key==='Escape' && tabIndents) { tabIndents=false; tab.setAttribute('aria-pressed','false'); return; }
    if (event.isComposing || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if ((event.key==='Tab' && tabIndents) || (event.key===']' && event.altKey)) {
      event.preventDefault();
      insert('    ');
    } else if (event.key === 'Enter' && !event.altKey && textarea.selectionStart === textarea.selectionEnd) {
      const beforeCaret = textarea.value.slice(0, textarea.selectionStart).split('\n').at(-1);
      const indent = beforeCaret.match(/^[ \t]*/)?.[0] ?? '';
      if (indent || beforeCaret.trimEnd().endsWith('{')) {
        event.preventDefault();
        insert('\n' + indent + (beforeCaret.trimEnd().endsWith('{') ? '    ' : ''));
      }
    }
  });

  surface.append(preview, textarea);
  box.append(gutter, surface);
  const tools = document.createElement('div');
  tools.className = 'q-editor-tools';
  const note = document.createElement('span');
  note.textContent = 'Curated answer check · code stays on this device';
  const indent = document.createElement('button');
  indent.type = 'button';
  indent.className = 'q-minor';
  indent.textContent = 'Indent';
  indent.setAttribute('aria-keyshortcuts', 'Alt+]');
  indent.addEventListener('click', () => insert('    '));
  const tool=(caption,handler)=>{
    const button=document.createElement('button');
    button.type='button';
    button.className='q-minor';
    button.textContent=caption;
    button.onclick=handler;
    return button;
  };
  const tab=tool('Tab indents',()=>{
    tabIndents=!tabIndents;
    tab.setAttribute('aria-pressed',String(tabIndents));
    note.textContent=tabIndents?'Press Esc to restore Tab navigation.':'Curated answer check · code stays on this device';
  });
  tab.setAttribute('aria-pressed','false');
  const copy=tool('Copy code',async()=>{
    try { await navigator.clipboard.writeText(textarea.value); note.textContent='Code copied.'; }
    catch { textarea.focus(); textarea.select(); note.textContent='Code selected. Use your device’s copy shortcut.'; }
  });
  const reset=tool('Reset code',()=>{
    textarea.focus();
    textarea.select();
    insert(starter);
  });
  note.setAttribute('role','status');
  tools.append(note, indent,tab,copy,reset);
  widget.append(box, tools);
  render();
  return widget;
}

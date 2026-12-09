import { button, escape, header } from '../../shared/ui.js';
import { glossary } from '../curriculum/glossary.js';
import { createCodeBlock } from '../exercises/code.js';

const keyRules = [
  ['Expressions and loops', 'w1-06', 'Integer division discards the fractional part. Postfix increment yields the old value. An && skips the right side when the left side is false.', 'int x = 5;\nint old = x++; // old = 5, x = 6\nboolean safe = x != 0 && 12 / x == 2;'],
  ['Arrays and references', 'w2-05', 'Array indices run from zero to length minus one. Assigning one reference to another variable makes a second way to reach the same object.', 'int[] first = {10, 20};\nint[] alias = first;\nalias[0] = 99; // first[0] is also 99'],
  ['Constructors and encapsulation', 'w3-05', 'A constructor sets up the object created by new. A private field can be read or changed through methods the class supplies.', 'class Cup {\n    private int size;\n    Cup(int size) { this.size = size; }\n    int getSize() { return size; }\n}'],
  ['Overloading, overriding and static hiding', 'w4-08', 'Declared argument types determine the overload. The runtime object determines which overridden instance method runs. A static method belongs to its declaring class.', 'Animal a = new Cat();\na.speak(); // If Cat overrides speak, Cat\'s body runs.'],
  ['Abstract classes and interfaces', 'w5-10', 'A concrete class supplies bodies for abstract methods it inherits. A class implementing two unrelated defaults with the same signature must resolve the conflict.', 'interface Greeter { void greet(); }\nclass Host implements Greeter {\n    public void greet() { System.out.println("Hello"); }\n}'],
  ['Exceptions and file I/O', 'w6-05', 'The first matching catch handles an exception. Try-with-resources closes resources when the block exits, including when an exception occurs.', 'try (var reader = java.nio.file.Files.newBufferedReader(path)) {\n    System.out.println(reader.readLine());\n} catch (java.io.IOException e) {\n    System.out.println(e.getMessage());\n}'],
  ['Swing and event listeners', 'w7-09', 'A listener is work registered to run when an event happens. Keep Swing updates on the event-dispatch thread and keep callbacks short.', 'button.addActionListener(event -> label.setText("Ready"));'],
  ['Thread start, join and shared data', 'w8-04', 'start schedules another thread. A direct run executes on the caller. join waits for a thread to finish. A plain count++ on shared state is a read, an add and a write.', 'Thread t = new Thread(() -> System.out.print("A"));\nt.start();\nt.join();\nSystem.out.print("B"); // AB'],
  ['Collections, generics and lambdas', 'w9-07', 'A List keeps order and allows duplicates. A Set keeps one of each value. Use extends to read a specific type and super to accept values of that type.', 'List<? super Integer> sink = new ArrayList<Number>();\nsink.add(4);\nObject value = sink.get(0);'],
];

export function sheetEntries(curriculum) {
  const shortcuts = keyRules.map(([title, lessonId, detail, code]) => ({ title, lessonId, detail, code }));
  const lessons = curriculum.ordered.filter(lesson => lesson.week > 0).map(lesson => ({
    title: lesson.title, lessonId: lesson.id, detail: lesson.steps[0] ?? lesson.objectives?.[0] ?? '',
    terms: [...lesson.concepts, ...(lesson.objectives ?? [])], code: lesson.example?.code, week: lesson.week,
  }));
  const terms = glossary.map(({ term, meaning, aliases }) => ({ title: term, detail: meaning, terms: aliases }));
  return [...shortcuts, ...lessons, ...terms];
}

export function findSheetEntries(entries, query) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return entries.filter(entry => {
    const search = [entry.title, entry.detail, ...(entry.terms ?? []), entry.code].join(' ').toLowerCase();
    return words.every(word => search.includes(word));
  });
}

export function showCheatSheet(root, curriculum, { back, practice }) {
  const entries = sheetEntries(curriculum);
  root.innerHTML = `${header('IOOP2 Cheat Sheet')}
    <section class="paper stack cram-sheet">
      <div class="row">${button('Back to Exam Cram', 'secondary', 'data-sheet-back')}</div>
      <label class="field" for="cram-sheet-query">Search Java concepts, exam rules and examples</label>
      <input id="cram-sheet-query" type="search" autocomplete="off" placeholder="Try postfix, finally, or thread">
      <small role="status" data-sheet-count></small>
      <div class="stack" data-sheet-matches></div>
    </section>`;

  const input = root.querySelector('input');
  const results = root.querySelector('[data-sheet-matches]');
  function update() {
    const matches = findSheetEntries(entries, input.value);
    const visible = input.value.trim() ? matches : matches.slice(0, keyRules.length);
    root.querySelector('[data-sheet-count]').textContent = input.value.trim()
      ? `${matches.length} matching entries` : 'Nine exam rules · Search to see all course topics and definitions';
    results.innerHTML = visible.map((entry, index) => `<details class="card" data-sheet-entry="${index}">
      <summary>${entry.week ? `Week ${entry.week} · ` : ''}${escape(entry.title)}</summary>
      <div class="stack"><p>${escape(entry.detail)}</p>
      ${entry.code ? '<div data-sheet-code></div>' : ''}
      ${entry.lessonId ? button('Practice this topic', 'small', 'data-sheet-practice') : ''}</div></details>`).join('');
    for (const [index, details] of [...results.children].entries()) {
      const entry = visible[index];
      const code = details.querySelector('[data-sheet-code]');
      if (code) details.ontoggle = () => {
        if (details.open && !code.hasChildNodes()) code.append(createCodeBlock(entry.code));
      };
      const control = details.querySelector('[data-sheet-practice]');
      if (control) control.onclick = () => practice(entry.lessonId);
    }
  }
  input.oninput = update;
  root.querySelector('[data-sheet-back]').onclick = back;
  update();
  input.focus();
}

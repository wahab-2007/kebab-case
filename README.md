# kebab-case

kebab-case combines IOOP2 Java study and AF2 mathematics in one browser app. It has a shared study dashboard, revision system, arcade, collection, and Settings.

## Study

- **IOOP2** has 117 lessons including nine Java-from-zero lessons, continuous study, 830 lesson exercises, 36 assessment questions, nine weekly assessments, a cumulative final, and configurable practice examinations. The Java Lab has precomputed traces, editable code repair, and quick references. The browser checks curated answers locally. Java examples and applicable output exercises are compiled and checked separately with the JDK.
- **AF2** has 100 checkpoints, 439 authored and generated practice questions, a Maths Lab with logic, sets, mappings, numbers, graphs and relations, and topic or full mock exams. Written proofs use worked marking guides for self-assessment.
- **Arcade** has 15 games. Java games include Syntax Sprint, Debug Dungeon, Code Builder, Object Factory and Thread Traffic. AF2 keeps all ten games, including the five modes of Infinite Propositional Logic and the Logic Rush range.
- **Revision** combines both courses in one round, with topic, week, difficulty, format and progress filters. The mistake notebook keeps the submitted answer, marking explanation and next review date.

In Java and AF2 lessons, open **More info** for extra context and a self-check. Use **Previous question** or **Skip question** to move around while keeping your input. If you reach the end with unanswered questions, you can return to them or finish the session.

## Settings and saves

## IOOP2 Exam Cram

Open [Exam Cram](https://wahab-2007.github.io/kebab-case/#ioop2/cram) from the IOOP2 course. **Learn through MCQs** walks through all nine teaching weeks. **High-Yield Cram** mixes trickier questions from different topics. **Weak Topics** uses your saved mistakes to pick different examples of the same concept. **Mock MCQ Examination** lets you choose the length and timer, then gives your score and explanations when you submit.

Press the number key for an answer and **Enter** to submit or continue. You can skip or revisit questions, retry in practice and reopen saved bookmarks. Quick Rules keeps the rules you encounter during a session and links to related questions. The cheat sheet searches course concepts, code examples and the Java glossary. The visualiser uses authored traces and recordings from the JDK debugger. Recorded values show what is in scope just before the highlighted line runs. Other questions use written explanations and guided walkthroughs where the course supplies them. The Java verification task compiles the examples with `--release 17` and checks outputs, compilation errors and runtime exceptions. To refresh the debugger recordings, run `node scripts/generate-cram-traces.mjs` with JDK 21 available.

Progress, personal bests, theme, and volume preferences are saved in the browser. Export a JSON backup from Settings to keep a copy. Import a kebab-case backup to restore both courses, or import an **Astro Java** or **all fine.** backup to replace just that course. Imports and resets ask for confirmation.

Interface and gameplay volume are separate. The short clicks, ticks and chimes are composed and synthesized in the browser. The new cues use the character of the user’s reference selections as inspiration. The build contains no recordings, audio packs, or background music.

## Run and verify

Use Node.js 22.13 or newer and a full JDK for the Java verification scripts.

```sh
npm ci
npm run dev
npm test
npm run test:content
npm run test:java
npm run build
npm run audit -- --build --history
npx playwright install chromium
npm run test:browser
```

`npm run preview` serves the production build. Chromium tests serve it under `/kebab-case/`, exercise navigation and study tools, and save desktop and mobile screenshots to `test-results/`. The repository audit inspects the Git index and, with the relevant flags, the complete branch history and production build.

## GitHub Pages

The static build uses relative assets and hash navigation and is intended for [GitHub Pages](https://wahab-2007.github.io/kebab-case/). Pushes to `main` run the verification workflow, audit the production build, and publish the verified artifact when the repository’s Pages source is set to GitHub Actions. A maintainer can rerun **Deploy kebab-case Pages** using **Run workflow** on `main`.

## Acknowledgements

The original study content, Java tools, and mathematical games were adapted from [Astro Java](https://github.com/wahab-2007/quest-for-coffee) and [all fine.](https://github.com/wahab-2007/all-fine). Educational explanations, questions, code samples and illustrations are independently authored. Original university documents and restricted course material are excluded.

<div align="center">

# δ Automata Study Suite

**Your automata tutor.**

Interactive lessons, step-by-step walkthroughs, draw-to-answer quizzes, and a playground for building your own finite automata, all in the browser.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![SVG](https://img.shields.io/badge/SVG-FFB13B?style=for-the-badge&logo=svg&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js_tests-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-8B5CF6?style=for-the-badge)

![Home](docs/screenshots/home.png)

</div>

## Features

### 📚 Lessons LE1–LE8
| Code | Topic |
|------|-------|
| LE1 | Finite Automata (DFA) |
| LE2 | Nondeterministic Finite Automata |
| LE3 | Conversion of NFA to DFA |
| LE4 | Epsilon NFA |
| LE5 | Minimization of DFA |
| LE6 | Mealy & Moore Machines |
| LE7 | Conversion of Mealy & Moore |
| LE8 | Regular Expressions |

- **Step-by-step walkthroughs** of every construction: subset construction, ε-closure removal, k-equivalence minimization, Thompson's construction, state elimination, and Moore ↔ Mealy conversion.
- **String simulation**: run an input through a machine one symbol at a time and watch the active states change.
- **Quizzes you answer by drawing.** Answers are checked for language equivalence, and a wrong answer shows the shortest string that tells your machine and the correct one apart.
- **Progress tracking** per lesson, saved in your browser.

### 🛠️ Playground
Build a machine in any of four ways. They all stay in sync:
- **Canvas**: click to place states, double-click to mark final, drag arrows between states. Includes pan, zoom, auto-layout, and undo.
- **Regular expression**: type `(a+b)*abb` and step through ε-NFA → NFA → DFA → minimal DFA.
- **Transition table**: edit the grid and the diagram updates right away.
- **5-tuple (JSON)**: write (Q, Σ, δ, q₀, F) directly.

Then use it:
- **Test**: step through a single string, or batch-test many strings at once.
- **Convert**: ε-NFA → NFA, NFA → DFA, minimize, complete with a dead state Φ, FA → regex, Moore ↔ Mealy, and rename states. You can load any result back into the editor.
- **Validate**: check whether the canvas matches a regular expression.
- Supports **DFA / NFA / ε-NFA acceptors** and **Moore / Mealy transducers**, and tells you which kind of machine you have built.

### ✨ Extras
- Light and dark themes (follows your OS by default)
- Keyboard accessible, with a skip link and ARIA labels
- Responsive layout with a mobile menu
- No build step and no dependencies

## Screenshots

| Lesson walkthrough | Playground |
|---|---|
| ![LE3 lesson](docs/screenshots/lesson.png) | ![Playground](docs/screenshots/playground.png) |

![LE5 Minimization](docs/screenshots/minimization.png)

## Getting started

No install needed. Open `index.html` in a browser, or serve the folder:

```bash
git clone https://github.com/mako2jz/automata-dcism.git
cd automata-dcism
npx serve .        # or: python -m http.server
```

### Run the tests

```bash
node tests/automata.test.js
```

## Project structure

```
index.html            App shell
css/style.css         Styles and themes
js/automata.js        Core algorithms (simulate, subset, minimize, regex ↔ FA, Moore/Mealy)
js/canvas.js          SVG rendering and the interactive diagram editor
js/lessons.js         Lesson content and quizzes
js/app.js             Router, lesson pages, and Playground
tests/                Node assertion tests for the algorithms
```

## License

[MIT](LICENSE) © mako2jz

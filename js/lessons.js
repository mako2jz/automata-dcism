// Lesson content. Diagrams are built with FA.M; stepper/quiz answers are computed from the algorithms.
(function () {
  const { M } = FA;

  // ---- machines used across lessons (all from the class slides unless noted) ----
  const X = {
    evenOnes: M({ start: 'E', accept: 'E', t: 'E 0 E; E 1 O; O 0 O; O 1 E' }),
    le1ex1: M({ start: 'A', accept: 'C', t: 'A 0 B; A 1 A; B 0 C; B 1 B; C 0,1 C' }),
    startsWith0: M({ start: 'A', accept: 'B', t: 'A 0 B; A 1 C; B 0,1 B; C 0,1 C', pos: { A: [80, 120], B: [240, 120], C: [80, 250] } }),
    length2: M({ start: 'A', accept: 'C', t: 'A 0,1 B; B 0,1 C; C 0,1 D; D 0,1 D' }),
    aFollowedByB: M({ start: 'A', accept: 'A', t: 'A b A; A a B; B b A; B a C; C a,b C' }),
    nfaEx1: M({ start: 'A', accept: 'B', t: 'A 0 A; A 0 B; A 1 A' }),
    endsWith1: M({ start: 'A', accept: 'B', t: 'A 0,1 A; A 1 B' }),
    contains0: M({ start: 'A', accept: 'B', t: 'A 0,1 A; A 0 B; B 0,1 B' }),
    startsBa: M({ start: 'A', accept: 'C', t: 'A b B; B a C; C a,b C' }),
    startsWith0NFA: M({ start: 'A', accept: 'B', t: 'A 0 B; B 0,1 B' }),
    le3ex1: M({ start: 'A', accept: 'C', t: 'A 0,1 A; A 0 B; B 1 C' }),
    le3ex2: M({ start: 'A', accept: 'C', alphabet: 'a b', t: 'A a A; A a B; A b C; B a A; B b B; C b A; C b B' }),
    contains10: M({ start: 'A', accept: 'C', t: 'A 0,1 A; A 1 B; B 0 C; C 0,1 C' }),
    le4slide: M({ start: 'A', accept: 'C', t: 'A 0 A; A ε B; B 1 B; B ε C; C 0,1 C' }),
    le4ex1: M({ start: 'A', accept: 'A', t: 'A ε C; A 1 B; B 0 B; B 0,1 C; C 0 A', pos: { A: [80, 120], C: [330, 120], B: [205, 240] } }),
    le4ex2: M({ start: '1', accept: '9', t: '1 ε 2; 1 ε 8; 2 ε 3; 2 ε 5; 3 a 4; 4 ε 7; 5 b 6; 6 ε 7; 7 ε 2; 7 ε 8; 8 a 9',
      pos: { 1: [60, 160], 2: [170, 160], 3: [260, 90], 4: [370, 90], 5: [260, 230], 6: [370, 230], 7: [460, 160], 8: [570, 160], 9: [680, 160] } }),
    min1: M({ start: 'A', accept: 'E', t: 'A 0 B; A 1 C; B 0 B; B 1 D; C 0 B; C 1 C; D 0 B; D 1 E; E 0 B; E 1 C' }),
    min2: M({ start: '1', accept: '3', t: '1 a 2; 1 b 6; 2 a 7; 2 b 3; 3 a 1; 3 b 3; 4 a 3; 4 b 7; 5 a 8; 5 b 6; 6 a 3; 6 b 7; 7 a 7; 7 b 5; 8 a 7; 8 b 3', states: '1 2 3 4 5 6 7 8' }),
    // own example: several final states
    min3: M({ start: 'A', accept: 'C D E', t: 'A 0 B; A 1 C; B 0 A; B 1 D; C 0 E; C 1 F; D 0 E; D 1 F; E 0 E; E 1 F; F 0,1 F' }),
    twosComp: M({ kind: 'mealy', start: 'A', t: 'A 0/0 A; A 1/1 B; B 0/1 B; B 1/0 B' }),
    moore01: M({ kind: 'moore', start: 'A', t: 'A 1 A; A 0 B; B 0 B; B 1 C; C 0 B; C 1 A', out: { A: 'b', B: 'b', C: 'a' } }),
    mooreEx3: M({ kind: 'moore', start: 'Q0', t: 'Q0 a Q1; Q0 b Q2; Q1 a Q2; Q1 b Q3; Q2 a Q3; Q2 b Q4; Q3 a Q4; Q3 b Q4; Q4 a Q0; Q4 b Q0', out: { Q0: 0, Q1: 0, Q2: 1, Q3: 0, Q4: 0 } }),
    mooreTable: M({ kind: 'moore', start: 'A', t: 'A 0 B; A 1 C; B 0 D; B 1 C; C 0 C; C 1 B; D 0 A; D 1 D', out: { A: 1, B: 0, C: 1, D: 1 } }),
    mealyDiagram: M({ kind: 'mealy', start: 'A', t: 'A 0/a B; A 1/a C; B 0/b B; B 1/a C; C 0/a B; C 1/b C', pos: { A: [80, 100], B: [280, 100], C: [180, 250] } }),
    mealyTable: M({ kind: 'mealy', start: 'Q0', t: 'Q0 a/0 Q3; Q0 b/1 Q1; Q1 a/1 Q0; Q1 b/0 Q3; Q2 a/1 Q2; Q2 b/0 Q2; Q3 a/0 Q1; Q3 b/1 Q0', states: 'Q0 Q1 Q2 Q3' }),
    // own example for state elimination
    elim: M({ start: 'A', accept: 'C', t: 'A a B; B b B; B a C; C b A', pos: { A: [80, 140], B: [230, 140], C: [380, 140] } }),
  };
  const runOut = (fa, w) => FA.runTransducer(fa, [...w]).outs.join('');
  const twos = w => [...runOut(X.twosComp, [...w].reverse().join(''))].reverse().join('');

  const LESSONS = [
    {
      id: 1, code: 'LE1', title: 'Finite Automata (DFA)',
      blurb: 'Alphabets, languages, the DFA 5-tuple, transition tables and designing DFAs directly.',
      sections: [
        { h: 'Automata theory & formal languages' },
        { p: `<b>Automata theory</b> studies abstract machines that process input according to fixed rules. A <b>formal language</b> is a set of strings built from an <b>alphabet</b> Σ. For Σ = {0,1}, one language is L = {strings with an even number of 1s}. "0110" ∈ L, "010" ∉ L.` },
        { p: `<table class="tt"><tr><th>Automaton</th><th>Recognizes</th><th>Typical language</th></tr>
          <tr><td>Finite automaton (DFA/NFA)</td><td>Regular languages</td><td>“ends in 01”, identifiers</td></tr>
          <tr><td>Pushdown automaton</td><td>Context-free languages</td><td>balanced parentheses, aⁿbⁿ</td></tr>
          <tr><td>Turing machine</td><td>Recursively enumerable languages</td><td>anything computable</td></tr></table>` },
        { fa: X.evenOnes, caption: 'A DFA for “even number of 1s”. E = seen an even number of 1s so far, O = odd. Reading 1 flips between them; 0 changes nothing.' },
        { h: 'Deterministic Finite Automaton' },
        { p: `A DFA accepts or rejects strings and has exactly <b>one</b> possible run for every input string. Its only memory is which state it is in. In a <b>state transition diagram</b>:
          <ul><li>a circle is a state; an arrow from nowhere marks the <b>start state</b>;</li>
          <li>a double circle is a <b>final (accepting) state</b>;</li>
          <li>a labelled arrow is a transition: on that symbol, move along the arrow.</li></ul>
          After the last symbol, the string is <b>accepted</b> if the machine is in a final state.` },
        { h: 'Formal definition — the 5-tuple' },
        { p: `A DFA is M = (Q, Σ, δ, q₀, F):
          <ul><li><b>Q</b> — finite set of states</li><li><b>Σ</b> — input alphabet</li>
          <li><b>δ</b> — transition function <b>Q × Σ → Q</b> (one next state per state and symbol)</li>
          <li><b>q₀</b> — start state</li><li><b>F</b> ⊆ Q — final states</li></ul>
          The same information can be written as a <b>transition table</b>: one row per state, one column per symbol. → marks the start state and * marks final states.` },
        { h: 'Example 1 — 5-tuple and transition table' },
        { fa: X.le1ex1, tuple: true, table: true, caption: 'This DFA accepts strings containing at least two 0s. A = no 0 yet, B = one 0, C = two or more.' },
        { sim: X.le1ex1, input: '1010', title: 'Run “1010” through Example 1' },
        { h: 'Direct design of a DFA' },
        { p: `<ol><li><b>Define the language</b> precisely (what makes a string valid?).</li>
          <li><b>Choose states (Q)</b>: each state remembers one fact about what has been read so far.</li>
          <li><b>Set the alphabet (Σ).</b></li>
          <li><b>Pick q₀ and F</b>: where you begin and which "memories" mean success.</li>
          <li><b>Define δ</b>: every state needs exactly one arrow per symbol. Strings that can never succeed go to a <b>dead (trap) state</b>.</li></ol>` },
        { reveal: X.startsWith0, title: 'Example 2 — L1: strings over {0,1} that start with 0', steps: [
          { s: 'A', text: '<b>Start state A</b>: nothing has been read yet. The first symbol decides everything.' },
          { s: 'A B', t: 'A 0 B', text: 'If the first symbol is 0 the string is valid no matter what follows. Go to <b>B</b> ("started with 0").' },
          { s: 'A B C', t: 'A 0 B; A 1 C', text: 'If the first symbol is 1 the string can never be valid. Go to dead state <b>C</b>.' },
          { s: 'A B C', t: 'A 0 B; A 1 C; B 0,1 B; C 0,1 C', text: 'Once in B or C, the answer never changes, so both loop on 0 and 1. Every state now has one arrow per symbol, so this is a complete DFA.' },
          { final: true, s: 'A B C', t: 'A 0 B; A 1 C; B 0,1 B; C 0,1 C', text: '<b>F = {B}</b>. Strings that end in B started with 0.' },
        ] },
        { reveal: X.length2, title: 'Example 2 — L2: strings over {0,1} of length 2', steps: [
          { s: 'A B C', t: 'A 0,1 B; B 0,1 C', text: 'Here the states count symbols: A = 0 read, B = 1 read, C = 2 read. The symbol itself does not matter, so each arrow is labelled 0,1.' },
          { s: 'A B C D', t: 'A 0,1 B; B 0,1 C; C 0,1 D; D 0,1 D', text: 'A third symbol makes the string too long, so it goes to dead state D, which traps forever.' },
          { final: true, s: 'A B C D', t: 'A 0,1 B; B 0,1 C; C 0,1 D; D 0,1 D', text: '<b>F = {C}</b>: exactly two symbols read.' },
        ] },
        { reveal: X.aFollowedByB, title: 'Example 2 — L3: over {a,b}, every a is followed by b', steps: [
          { s: 'A', t: 'A b A', text: 'A = "every a so far has been followed by b" (also true for ε). Reading b keeps that true.' },
          { s: 'A B', t: 'A b A; A a B; B b A', text: 'Reading a creates a debt: we are in B, "waiting for a b". A b pays it, so go back to A.' },
          { s: 'A B C', t: 'A b A; A a B; B b A; B a C; C a,b C', text: 'Another a while waiting means an a was <i>not</i> followed by b. That can never be fixed, so go to dead state C.' },
          { final: true, s: 'A B C', t: 'A b A; A a B; B b A; B a C; C a,b C', text: '<b>F = {A}</b>. The start state is also final because ε has no a, so the rule holds trivially.' },
        ] },
      ],
      quiz: [
        { type: 'mcq', q: 'In a DFA, the transition function δ has type…', options: ['Q × Σ → Q', 'Q × Σ → 2^Q', 'Q → Σ', 'Q × (Σ ∪ {ε}) → 2^Q'], answer: 0, explain: 'Deterministic means exactly one next state for each (state, symbol) pair.' },
        { type: 'mcq', q: 'A double circle in a state diagram marks…', options: ['the start state', 'a dead state', 'a final (accepting) state', 'a state with a self-loop'], answer: 2 },
        { type: 'text', fa: X.le1ex1, q: 'In Example 1 (shown), which state does the DFA end in after reading <code>0110</code>?', answer: () => FA.simulate(X.le1ex1, [...'0110']).steps.at(-1).set.values().next().value, explain: 'A -0→ B -1→ B -1→ B -0→ C.' },
        { type: 'draw', q: 'Draw a <b>DFA</b> over {0,1} that accepts strings <b>ending in 01</b>.', target: '(0+1)*01', kind: 'dfa', sigma: ['0', '1'] },
        { type: 'draw', q: 'Draw a <b>DFA</b> over {0,1} that accepts strings with an <b>even number of 0s</b>.', target: '1*(01*01*)*', kind: 'dfa', sigma: ['0', '1'] },
      ],
    },
    {
      id: 2, code: 'LE2', title: 'Nondeterministic Finite Automata',
      blurb: 'Being in several states at once, δ: Q × Σ → 2^Q, and designing NFAs.',
      sections: [
        { h: 'What is an NFA?' },
        { p: `A <b>nondeterministic finite automaton</b> can be in <b>several states at once</b>. From a state, a symbol may lead to any <i>set</i> of states: one, several, or none (Φ). If no move exists, that copy of the machine simply dies.
          <br>An NFA <b>accepts</b> if <i>any</i> sequence of choices ends in a final state.` },
        { p: `<b>Formal definition</b>: M = (Q, Σ, δ, q₀, F). Everything matches a DFA except <b>δ : Q × Σ → 2^Q</b> (the power set: δ returns a set of states).` },
        { h: 'Example 1' },
        { fa: X.nfaEx1, tuple: true, table: true, caption: 'From A on 0 the NFA can stay in A or move to B. B has no moves (Φ). It accepts strings ending in 0.' },
        { sim: X.nfaEx1, input: '1100', title: 'Run “1100”: follow every possible path at once' },
        { h: 'Why NFAs are easier to design' },
        { p: `In an NFA you describe only the transitions that <b>lead to success</b> and leave everything else out. No dead states are needed. You can "guess" when the important part of the string begins.
          <table class="tt"><tr><th></th><th>DFA</th><th>NFA</th></tr><tr><td>Moves per (state, symbol)</td><td>exactly 1</td><td>0, 1 or more</td></tr><tr><td>Dead state needed</td><td>often</td><td>no</td></tr><tr><td>Acceptance</td><td>the single run ends in F</td><td>some run ends in F</td></tr><tr><td>Power</td><td colspan="2" style="text-align:center">equal — both recognize exactly the regular languages</td></tr></table>` },
        { reveal: X.endsWith1, title: 'Example 2 — L1: strings over {0,1} that end with 1', steps: [
          { s: 'A', t: 'A 0,1 A', text: 'A loops on everything: "still reading the prefix, whatever it is".' },
          { s: 'A B', t: 'A 0,1 A; A 1 B', text: 'On a 1 the NFA can also <b>guess</b> "this is the last symbol" and jump to B. B has no outgoing moves, so the guess survives only if the input really ends here.' },
          { final: true, s: 'A B', t: 'A 0,1 A; A 1 B', text: '<b>F = {B}</b>. Two states. The DFA for this language also needs two states, but here we never had to think about the "wrong" cases.' },
        ] },
        { reveal: X.contains0, title: 'Example 2 — L2: strings over {0,1} that contain 0', steps: [
          { s: 'A B', t: 'A 0,1 A; A 0 B', text: 'Skip any prefix in A, then guess "this 0 is the one" and move to B.' },
          { final: true, s: 'A B', t: 'A 0,1 A; A 0 B; B 0,1 B', text: 'After the 0 anything may follow, so B loops on 0,1. <b>F = {B}</b>.' },
        ] },
        { reveal: X.startsBa, title: 'Example 2 — L3: strings over {a,b} that start with ba', steps: [
          { s: 'A B C', t: 'A b B; B a C', text: 'Spell out the required prefix: A -b→ B -a→ C.' },
          { final: true, s: 'A B C', t: 'A b B; B a C; C a,b C', text: 'Anything may follow, so C loops. Missing moves (A on a, B on b) just mean "that path dies". No dead state is needed. <b>F = {C}</b>.' },
        ] },
      ],
      quiz: [
        { type: 'mcq', q: 'In an NFA, what happens when there is no transition for the current symbol?', options: ['The input is rejected immediately', 'That path dies; other paths continue', 'The machine stays in the same state', 'It moves to the start state'], answer: 1 },
        { type: 'text', fa: X.nfaEx1, q: 'Using Example 1 (shown), what <b>set</b> of states is the NFA in after reading <code>10</code>? (e.g. A,B)', answer: () => [...FA.simulate(X.nfaEx1, [...'10']).steps.at(-1).set].join(','), mode: 'set' },
        { type: 'mcq', q: 'Which statement is true?', options: ['NFAs recognize more languages than DFAs', 'DFAs recognize more languages than NFAs', 'NFAs and DFAs recognize exactly the same languages', 'NFAs cannot have final states'], answer: 2 },
        { type: 'draw', q: 'Draw an <b>NFA</b> over {a,b} accepting strings that <b>end with ab</b>.', target: '(a+b)*ab', kind: 'nfa', sigma: ['a', 'b'] },
        { type: 'draw', q: 'Draw an <b>NFA</b> over {0,1} accepting strings that <b>contain 11</b>.', target: '(0+1)*11(0+1)*', kind: 'nfa', sigma: ['0', '1'] },
      ],
    },
    {
      id: 3, code: 'LE3', title: 'Conversion of NFA to DFA',
      blurb: 'Subset construction: each DFA state is a set of NFA states.',
      sections: [
        { h: 'NFA ≅ DFA' },
        { p: 'Every DFA is already an NFA, but not the other way round. Still, every NFA has an <b>equivalent DFA</b> accepting the same language. For L = strings starting with 0:' },
        { row: [{ fa: X.startsWith0NFA, caption: 'NFA: A on 1 is Φ.', table: true }, { fa: X.startsWith0, caption: 'DFA: the missing move goes to dead state C.', table: true }] },
        { h: 'Subset construction' },
        { p: `<ol><li>The DFA's start state is <b>{q₀}</b>.</li>
          <li>For each new DFA state S and symbol a: δ<sub>D</sub>(S, a) = ⋃<sub>q∈S</sub> δ<sub>N</sub>(q, a).</li>
          <li>If that union is a set you haven't seen, it becomes a new DFA state (add a row). An empty set becomes the dead state <b>Φ</b>.</li>
          <li>Repeat until no new sets appear.</li>
          <li>A DFA state is <b>final</b> if its set contains any NFA final state.</li></ol>
          Only reachable subsets are built, so the result is usually far smaller than the 2ⁿ worst case.` },
        { algo: 'subset', fa: X.le3ex1, title: 'Example 1 — convert the NFA (strings ending in 01)' },
        { h: 'Example 2' },
        { p: 'Find the equivalent DFA for M = [{A,B,C}, (a,b), δ, A, {C}], where δ is:' },
        { table: X.le3ex2 },
        { algo: 'subset', fa: X.le3ex2, title: 'Example 2 — subset construction' },
        { h: 'Example 3' },
        { p: 'Design an NFA for L = strings over {0,1} that <b>contain 10</b>, then convert it. The NFA: skip in A, guess the "1" (→B), read the "0" (→C), then anything.' },
        { algo: 'subset', fa: X.contains10, title: 'Example 3 — contains 10' },
      ],
      quiz: [
        { type: 'mcq', q: 'An NFA has n states. What is the largest number of states its subset-construction DFA can have?', options: ['n', '2n', 'n²', '2ⁿ'], answer: 3 },
        { type: 'text', fa: X.le3ex2, showTable: true, q: 'How many states does the DFA for Example 2 have, counting the dead state Φ?', answer: () => String(FA.subset(X.le3ex2).fa.states.length) },
        { type: 'text', fa: X.le3ex1, q: 'Converting Example 1 (shown): which DFA state do you reach from <b>AB</b> on input <b>1</b>?', answer: () => FA.subset(X.le3ex1).fa.trans.find(t => t.from === 'AB' && t.sym === '1').to, explain: 'δ(A,1) ∪ δ(B,1) = {A} ∪ {C} = {A,C} → state AC.' },
        { type: 'draw', fa: X.contains10, q: 'Draw the <b>DFA</b> equivalent to this NFA (contains 10). Any correct DFA counts.', target: X.contains10, kind: 'dfa', sigma: ['0', '1'] },
      ],
    },
    {
      id: 4, code: 'LE4', title: 'Epsilon NFA',
      blurb: 'ε-transitions, ε-closure, and converting an ε-NFA to an NFA.',
      sections: [
        { h: 'NFAs with ε-transitions' },
        { p: 'An <b>ε-transition</b> moves to another state <b>without reading any input</b>. It happens spontaneously, so the machine may be in that state "for free".' },
        { fa: X.le4slide, caption: 'A reads 0s, then may slide (ε) to B to read 1s, then slide to C. Accepts 0*1*(anything). C accepts everything, so this accepts every string.' },
        { h: 'ε-closure' },
        { p: '<b>ε-closure(q)</b>, written <b>ε*(q)</b>, is the set of states reachable from q using only ε-transitions. It always includes q itself. In the diagram above, ε*(A) = {A,B,C}, ε*(B) = {B,C}, ε*(C) = {C}.' },
        { h: 'Converting ε-NFA → NFA' },
        { p: `For every state q and symbol a, compute <b>δ'(q, a) = ε*( δ( ε*(q), a ) )</b>:
          <ol><li>take the ε-closure of q,</li><li>follow a from any of those states,</li><li>take the ε-closure of where you land.</li></ol>
          The states stay the same and the ε-arrows disappear. A state becomes <b>final</b> if its ε-closure contains a final state. That is why A is starred in the slide table: A can reach C using ε alone.` },
        { algo: 'eps', fa: X.le4slide, title: 'Convert the slide ε-NFA' },
        { h: 'Examples' },
        { algo: 'eps', fa: X.le4ex1, title: 'Example 1' },
        { algo: 'eps', fa: X.le4ex2, title: 'Example 2 — states 1 to 9 (this is (a+b)*a)' },
      ],
      quiz: [
        { type: 'text', fa: X.le4ex2, q: 'In Example 2 (shown), what is ε*(1)? (comma-separated, e.g. 1,2,3)', answer: () => [...FA.closure(X.le4ex2, ['1'])].join(','), mode: 'set' },
        { type: 'text', fa: X.le4ex1, q: 'In Example 1 (shown), what is ε*(A)?', answer: () => [...FA.closure(X.le4ex1, ['A'])].join(','), mode: 'set' },
        { type: 'mcq', q: 'After converting an ε-NFA to an NFA, which states are final?', options: ['Only the original final states', 'States whose ε-closure contains an original final state', 'Every state with an ε-transition', 'Only the start state'], answer: 1 },
        { type: 'draw', fa: X.le4ex1, q: 'Draw an NFA <b>without ε-transitions</b> that is equivalent to Example 1 (shown).', target: X.le4ex1, kind: 'noeps', sigma: ['0', '1'] },
      ],
    },
    {
      id: 5, code: 'LE5', title: 'Minimization of DFA',
      blurb: 'Equivalent states, k-equivalence partitioning, unreachable states.',
      sections: [
        { h: 'Equivalent states' },
        { p: `Two states A and B are <b>equivalent</b> if, for <b>every</b> input string x, δ(A,x) and δ(B,x) are both final or both non-final. No experiment can tell them apart, so they can be merged.
          <br>They are <b>k-equivalent</b> if this holds for all strings of length ≤ k.` },
        { h: 'Procedure (k-equivalence)' },
        { p: `<ol><li><b>Remove unreachable states</b> (no path from the start reaches them).</li>
          <li><b>0-equivalence</b>: split into {non-final} and {final}.</li>
          <li><b>k-equivalence</b>: inside each group, two states stay together only if, for every symbol, they move into the same (k−1)-group.</li>
          <li>Stop when a step changes nothing. Each group becomes one state.</li></ol>` },
        { algo: 'min', fa: X.min1, table: true, title: 'Example 1' },
        { h: 'More examples' },
        { algo: 'min', fa: X.min2, table: true, title: 'Example 2 — 8 states (state 4 is unreachable)' },
        { algo: 'min', fa: X.min3, title: 'Example 3 — multiple final states' },
      ],
      quiz: [
        { type: 'text', fa: X.min2, showTable: true, q: 'How many states does the minimal DFA for Example 2 have?', answer: () => String(FA.minimize(X.min2).fa.states.length) },
        { type: 'mcq', q: 'What is the 0-equivalence partition of Example 1 (final state E)?', options: ['{A,B,C,D,E}', '{A,B,C,D} {E}', '{A,C} {B} {D} {E}', '{A} {B} {C} {D} {E}'], answer: 1 },
        { type: 'mcq', q: 'Which states are merged in the minimal DFA of Example 1?', options: ['A and B', 'A and C', 'B and D', 'None'], answer: 1 },
        { type: 'draw', fa: X.min3, q: 'Draw the <b>minimal DFA</b> for Example 3 (shown).', target: X.min3, kind: 'dfa', maxStates: () => FA.minimize(X.min3).fa.states.length, sigma: ['0', '1'] },
      ],
    },
    {
      id: 6, code: 'LE6', title: 'Mealy & Moore Machines',
      blurb: 'Finite automata with output: output on transitions vs. output on states.',
      sections: [
        { h: 'Finite automata with outputs' },
        { p: 'These machines do not accept or reject. They <b>translate</b>: each step prints an output symbol. They have no final states.' },
        { h: 'Mealy machine — output on transitions' },
        { p: `6-tuple (Q, Σ, Δ, δ, λ, q₀): Q states, Σ input alphabet, <b>Δ output alphabet</b>, δ: Q × Σ → Q, <b>λ: Q × Σ → Δ</b>, q₀ start.
          Arrows are labelled <code>input/output</code>. For an input of length n the output has length <b>n</b>.` },
        { h: 'Moore machine — output on states' },
        { p: `Same 6-tuple, but <b>λ: Q → Δ</b>: each state has a fixed output, written <code>A/b</code> inside the circle. The start state prints before any input is read, so the output has length <b>n + 1</b>.` },
        { h: 'Example 1 — Mealy machine for 2’s complement' },
        { p: 'Read the binary number <b>right to left</b> (least significant bit first). Copy bits unchanged up to and including the first 1, then flip every bit after it. Ignore the final carry.' },
        { reveal: X.twosComp, title: '2’s complement Mealy machine', steps: [
          { s: 'A', t: 'A 0/0 A', text: 'A = "no 1 seen yet". 0s are copied: 0/0.' },
          { s: 'A B', t: 'A 0/0 A; A 1/1 B', text: 'The first 1 is also copied (1/1), then we switch to B = "flip mode".' },
          { s: 'A B', t: 'A 0/0 A; A 1/1 B; B 0/1 B; B 1/0 B', text: 'In B every bit is inverted: 0/1 and 1/0.' },
        ] },
        { sim: X.twosComp, input: '0100', title: 'Run 0010 (fed LSB first as 0100) → output reversed is 1110' },
        { h: 'Example 2 — Moore machine that prints a after “01”' },
        { reveal: X.moore01, title: 'Print a whenever 01 is seen', steps: [
          { s: 'A', t: 'A 1 A', text: 'A/b: nothing useful seen. 1s keep us here.' },
          { s: 'A B', t: 'A 1 A; A 0 B; B 0 B', text: 'B/b: the last symbol was 0, the first half of 01. More 0s keep us in B.' },
          { s: 'A B C', t: 'A 1 A; A 0 B; B 0 B; B 1 C', text: 'C/a: we just read 01, so this state prints <b>a</b>.' },
          { s: 'A B C', t: 'A 1 A; A 0 B; B 0 B; B 1 C; C 0 B; C 1 A', text: 'From C a 0 might start a new 01 (→B); a 1 resets (→A).' },
        ] },
        { h: 'Example 3 — run a Moore machine' },
        { p: 'Σ = {a,b}, Δ = {0,1}. Find the outputs for (i) aabab (ii) abbb (iii) ababb.' },
        { fa: X.mooreEx3, table: true },
        { sim: X.mooreEx3, input: 'aabab', title: '(i) aabab' },
      ],
      quiz: [
        { type: 'mcq', q: 'For an input of length n, a Moore machine prints…', options: ['n symbols', 'n + 1 symbols', 'n − 1 symbols', '2n symbols'], answer: 1, explain: 'The start state prints before any input is read.' },
        { type: 'mcq', q: 'In a Mealy machine, the output function is…', options: ['λ: Q → Δ', 'λ: Q × Σ → Δ', 'λ: Σ → Δ', 'λ: Q × Δ → Σ'], answer: 1 },
        { type: 'text', fa: X.mooreEx3, showTable: true, q: 'Example 3: what is the output for <code>abbb</code>?', answer: () => runOut(X.mooreEx3, 'abbb') },
        { type: 'text', fa: X.mooreEx3, showTable: true, q: 'Example 3: what is the output for <code>ababb</code>?', answer: () => runOut(X.mooreEx3, 'ababb') },
        { type: 'text', q: 'Using the 2’s complement rule, what is the 2’s complement of <code>0110</code>?', answer: () => twos('0110') },
      ],
    },
    {
      id: 7, code: 'LE7', title: 'Conversion of Mealy & Moore',
      blurb: 'Moore → Mealy (push outputs onto arrows) and Mealy → Moore (split states).',
      sections: [
        { h: 'Moore → Mealy' },
        { p: 'Keep the same states. A Moore state p prints λ(p) when you <b>enter</b> it, so give that output to every arrow <b>into</b> p: <code>q -a→ p</code> becomes <code>q -a/λ(p)→ p</code>. The only difference left is that the Mealy machine does not print the Moore start output.' },
        { algo: 'moore2mealy', fa: X.moore01, title: 'Convert the Moore diagram' },
        { algo: 'moore2mealy', fa: X.mooreTable, table: true, title: 'Convert the Moore table' },
        { h: 'Mealy → Moore' },
        { p: `A Moore state has <b>one</b> output, but a Mealy state may be entered by arrows printing different things. So:
          <ol><li>For each state, list the outputs on its <b>incoming</b> transitions.</li>
          <li>If there is more than one, <b>split</b> the state into one copy per output (Q1 → Q10, Q11).</li>
          <li>Each copy keeps all of the original outgoing transitions. Point each arrow at the copy whose output matches what that arrow printed.</li></ol>
          A Mealy machine with n states and m outputs becomes a Moore machine with at most n·m states.` },
        { algo: 'mealy2moore', fa: X.mealyDiagram, title: 'Convert the Mealy diagram' },
        { algo: 'mealy2moore', fa: X.mealyTable, table: true, title: 'Convert the Mealy table' },
      ],
      quiz: [
        { type: 'text', fa: X.mealyTable, showTable: true, q: 'How many states does the Moore machine have after converting the Mealy table (shown)?', answer: () => String(FA.mealyToMoore(X.mealyTable).fa.states.length) },
        { type: 'text', fa: X.mealyDiagram, q: 'Converting this Mealy machine to Moore: how many states will the Moore machine have?', answer: () => String(FA.mealyToMoore(X.mealyDiagram).fa.states.length), explain: 'B is entered with outputs a and b, and C with a and b, so both split. A has no incoming arrows and stays one state.' },
        { type: 'text', fa: X.mooreTable, showTable: true, q: 'Converting the Moore table to Mealy: what does the transition D -0→ A print?', answer: () => X.mooreTable.states.find(s => s.id === 'A').out },
        { type: 'mcq', q: 'In Moore → Mealy conversion, the output on arrow q -a→ p is…', options: ['λ(q)', 'λ(p)', 'a', 'always 0'], answer: 1 },
      ],
    },
    {
      id: 8, code: 'LE8', title: 'Regular Expressions',
      blurb: 'Regex rules, Thompson’s construction to ε-NFA → DFA, and FA → regex by state elimination.',
      sections: [
        { h: 'Regular expressions' },
        { p: `Regular expressions describe sets of strings algebraically:
          <ol><li>Any terminal symbol of Σ, plus <b>ε</b> and <b>∅</b>, is a regular expression.</li>
          <li><b>Union</b> of two REs is an RE: <code>a + b</code>.</li>
          <li><b>Concatenation</b> is an RE: <code>a · b</code> (usually written <code>ab</code>).</li>
          <li><b>Iteration (Kleene closure)</b> is an RE: <code>a*</code> means zero or more a's. <code>x⁺ = xx*</code> means one or more.</li>
          <li>Only expressions built from these rules are regular expressions.</li></ol>
          Precedence: <b>*</b> binds tightest, then concatenation, then <b>+</b>.` },
        { p: `<table class="tt"><tr><th>Set</th><th>Regular expression</th></tr>
          <tr><td>{0, 1, 2}</td><td>0 + 1 + 2</td></tr><tr><td>{ab}</td><td>ab</td></tr>
          <tr><td>{abb, a, b, bba}</td><td>abb + a + b + bba</td></tr><tr><td>{ε, 0, 00, 000, …}</td><td>0*</td></tr>
          <tr><td>{1, 11, 111, …}</td><td>1⁺ = 11*</td></tr></table>` },
        { h: 'RE → finite automaton' },
        { p: 'Without ε, the basic shapes are:' },
        { row: [
          { fa: M({ start: 'A', accept: 'B', t: 'A x,y B' }), caption: 'x + y' },
          { fa: M({ start: 'A', accept: 'C', t: 'A x B; B y C' }), caption: 'xy' },
          { fa: M({ start: 'A', accept: 'A', t: 'A x A' }), caption: 'x*' },
          { fa: M({ start: 'A', accept: 'B', t: 'A x B; B x B' }), caption: 'x⁺ = xx*' },
        ] },
        { p: '<b>Thompson’s construction</b> (ε-NFA) builds one small machine per symbol and joins them with ε-moves. Each operator has a fixed shape, so it works for any expression. Try the slide examples below, or type your own. Use <code>+</code> for union.' },
        { regexLab: ['(a+b)c', '01*0', 'x(yz)*', 'abc*+j+k', '10+(0+11)0*1', '(x+y)*', 'a*bc', '(1+0)*1(0+1)*0', 'ac+(a+b)*d+bcd*', '(0+11)(1+00)*'] },
        { h: 'FA → regular expression (state elimination)' },
        { p: `<ol><li>The <b>initial state</b> must have <b>no incoming edges</b>. If it has some, add a new start with ε.</li>
          <li>The <b>final state</b> must have <b>no outgoing edges</b>. If it has some, add a new final with ε.</li>
          <li>There must be <b>only one final state</b>. If there are several, join them by ε to one new final.</li>
          <li>Eliminate the other states one at a time. Each path p → q → r is replaced by the edge <code>R(p,q) R(q,q)* R(q,r)</code>, which is added (+) to any existing p → r label.</li></ol>
          The order of elimination changes the shape of the answer, but not the language.` },
        { algo: 'elim', fa: X.elim, title: 'State elimination example (type an order to try others)' },
      ],
      quiz: [
        { type: 'mcq', q: 'Which string is in L(01*0)?', options: ['01', '0110', '0111', '10'], answer: 1 },
        { type: 'mcq', q: 'Is “aabb” in L((a+b)*abb)?', options: ['Yes', 'No'], answer: 0 },
        { type: 'regex', q: 'Write a regular expression over {0,1} for strings that <b>end with 01</b>.', target: '(0+1)*01' },
        { type: 'regex', fa: X.le1ex1, q: 'Write a regular expression for the language of this DFA (strings with at least two 0s).', target: X.le1ex1 },
        { type: 'draw', q: 'Draw an ε-NFA (or any FA) for <code>(0+11)(1+00)*</code>.', target: '(0+11)(1+00)*', kind: 'any', sigma: ['0', '1'] },
      ],
    },
  ];

  const EXAMPLES = [
    ['LE1 Ex1 — at least two 0s (DFA)', X.le1ex1], ['LE1 — even number of 1s', X.evenOnes], ['LE1 — starts with 0 (DFA)', X.startsWith0],
    ['LE2 Ex1 — NFA ends with 0', X.nfaEx1], ['LE3 Ex1 — NFA ends with 01', X.le3ex1], ['LE3 Ex2 — NFA table', X.le3ex2], ['LE3 Ex3 — NFA contains 10', X.contains10],
    ['LE4 — ε-NFA (slide)', X.le4slide], ['LE4 Ex1 — ε-NFA', X.le4ex1], ['LE4 Ex2 — ε-NFA 1..9', X.le4ex2],
    ['LE5 Ex1 — DFA to minimize', X.min1], ['LE5 Ex2 — 8-state DFA', X.min2], ['LE5 Ex3 — multiple finals', X.min3],
    ['LE6 — 2’s complement (Mealy)', X.twosComp], ['LE6 — prints a after 01 (Moore)', X.moore01], ['LE6 Ex3 — Moore Q0..Q4', X.mooreEx3],
    ['LE7 — Moore table', X.mooreTable], ['LE7 — Mealy diagram', X.mealyDiagram], ['LE7 — Mealy table', X.mealyTable], ['LE8 — state elimination', X.elim],
  ];

  window.COURSE = { LESSONS, EXAMPLES, X };
})();

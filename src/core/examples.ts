import type { Doc, State, Transition } from "./model";

type S = [id: string, x: number, y: number, label: string, accepting?: boolean];
type T = [from: string, to: string, label: string, bend?: number];

function build(name: string, states: S[], transitions: T[], startId: string, startAngle?: number): Doc {
  return {
    version: 1,
    name,
    states: states.map(([id, x, y, label, accepting]): State => ({ id, x, y, label, accepting: !!accepting })),
    transitions: transitions.map(([from, to, label, bend], i): Transition => ({ id: `t${i}`, from, to, label, bend: bend ?? 0 })),
    startId,
    ...(startAngle !== undefined ? { startAngle } : {}),
  };
}

const UP = -Math.PI / 2;
const DOWN = Math.PI / 2;

export type Example = { id: string; title: string; description: string; doc: Doc; samples: { input: string; accept: boolean }[] };

export const EXAMPLES: Example[] = [
  {
    id: "div3",
    title: "Binary divisible by 3",
    description: "DFA reading a binary number; the state is the remainder mod 3.",
    doc: build(
      "Binary numbers divisible by 3",
      [
        ["r0", 200, 200, "q_0", true],
        ["r1", 360, 200, "q_1"],
        ["r2", 520, 200, "q_2"],
      ],
      [
        ["r0", "r0", "0", UP],
        ["r0", "r1", "1"],
        ["r1", "r0", "1"],
        ["r1", "r2", "0"],
        ["r2", "r1", "0"],
        ["r2", "r2", "1", UP],
      ],
      "r0",
    ),
    samples: [
      { input: "0", accept: true },
      { input: "11", accept: true },
      { input: "110", accept: true },
      { input: "1001", accept: true },
      { input: "10", accept: false },
      { input: "111", accept: false },
    ],
  },
  {
    id: "ends-ab",
    title: "Strings ending in ab",
    description: "DFA over {a, b} that accepts words whose last two letters are ab.",
    doc: build(
      "Strings ending in ab",
      [
        ["e0", 200, 220, "q_0"],
        ["e1", 360, 220, "q_1"],
        ["e2", 520, 220, "q_2", true],
      ],
      [
        ["e0", "e0", "b", UP],
        ["e0", "e1", "a"],
        ["e1", "e1", "a", UP],
        ["e1", "e2", "b"],
        ["e2", "e1", "a"],
        ["e2", "e0", "b", -0.4],
      ],
      "e0",
    ),
    samples: [
      { input: "ab", accept: true },
      { input: "bbab", accept: true },
      { input: "aab", accept: true },
      { input: "aba", accept: false },
      { input: "abb", accept: false },
      { input: "", accept: false },
    ],
  },
  {
    id: "even0",
    title: "Even number of 0s",
    description: "DFA over {0, 1} that accepts strings with an even count of 0s.",
    doc: build(
      "Even number of 0s",
      [
        ["v0", 220, 200, "even", true],
        ["v1", 420, 200, "odd"],
      ],
      [
        ["v0", "v0", "1", UP],
        ["v0", "v1", "0"],
        ["v1", "v0", "0"],
        ["v1", "v1", "1", UP],
      ],
      "v0",
    ),
    samples: [
      { input: "", accept: true },
      { input: "1001", accept: true },
      { input: "00", accept: true },
      { input: "0", accept: false },
      { input: "1011", accept: false },
    ],
  },
  {
    id: "enfa",
    title: "ε-NFA: a* or (ab)*",
    description: "ε-moves branch into two machines; the input is accepted if either branch accepts.",
    doc: build(
      "a* ∪ (ab)*",
      [
        ["n0", 180, 220, "q_0"],
        ["n1", 340, 130, "q_1", true],
        ["n2", 340, 310, "q_2", true],
        ["n3", 520, 310, "q_3"],
      ],
      [
        ["n0", "n1", "\\epsilon"],
        ["n0", "n2", "\\epsilon"],
        ["n1", "n1", "a", 0],
        ["n2", "n3", "a"],
        ["n3", "n2", "b"],
      ],
      "n0",
    ),
    samples: [
      { input: "", accept: true },
      { input: "aaa", accept: true },
      { input: "abab", accept: true },
      { input: "aba", accept: false },
      { input: "b", accept: false },
    ],
  },
  {
    id: "traffic",
    title: "Traffic light",
    description: "A timer (t) cycles the lights; an emergency signal (e) forces red. Symbols are separated by spaces.",
    doc: build(
      "Traffic light",
      [
        ["l0", 220, 140, "red", true],
        ["l1", 460, 140, "green"],
        ["l2", 340, 330, "yellow"],
      ],
      [
        ["l0", "l1", "t"],
        ["l1", "l2", "t"],
        ["l2", "l0", "t"],
        ["l1", "l0", "e"],
        ["l2", "l2", "e", DOWN],
        ["l0", "l0", "e", UP],
      ],
      "l0",
    ),
    samples: [
      { input: "t t t", accept: true },
      { input: "t e", accept: true },
      { input: "t t", accept: false },
      { input: "t", accept: false },
    ],
  },
  {
    id: "vending",
    title: "Vending machine",
    description: "A 15¢ machine taking nickels (n, 5¢) and dimes (d, 10¢); it accepts once 15¢ is paid.",
    doc: build(
      "Vending machine (15¢)",
      [
        ["c0", 160, 220, "0¢"],
        ["c5", 320, 220, "5¢"],
        ["c10", 480, 220, "10¢"],
        ["c15", 640, 220, "15¢", true],
      ],
      [
        ["c0", "c5", "n"],
        ["c5", "c10", "n"],
        ["c10", "c15", "n,d"],
        ["c0", "c10", "d", -0.3],
        ["c5", "c15", "d", 0.3],
        ["c15", "c15", "n,d", 0],
      ],
      "c0",
    ),
    samples: [
      { input: "nnn", accept: true },
      { input: "dn", accept: true },
      { input: "nd", accept: true },
      { input: "dd", accept: true },
      { input: "nn", accept: false },
      { input: "d", accept: false },
    ],
  },
];

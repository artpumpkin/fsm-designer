export type State = { id: string; x: number; y: number; label: string; accepting: boolean };

export type Transition = {
  id: string;
  from: string;
  to: string;
  label: string;
  /**
   * from !== to: signed curvature of the arc, as the perpendicular distance of the arc midpoint
   * from the chord divided by the chord length (0 = straight, positive bulges to the left of travel).
   * from === to: angle of the self-loop around the state, in radians (screen coordinates, y down).
   */
  bend: number;
  /** Extra distance in px between the arc and its label. */
  labelOffset?: number;
};

export type Doc = {
  version: 1;
  name: string;
  states: State[];
  transitions: Transition[];
  startId: string | null;
  /** Direction the start arrow comes from, in radians (default: from the left). */
  startAngle?: number;
};

export const STATE_RADIUS = 28;
export const ACCEPT_INSET = 5;
export const DEFAULT_START_ANGLE = Math.PI;
export const GRID_SIZE = 20;

export function emptyDoc(name = "Untitled"): Doc {
  return { version: 1, name, states: [], transitions: [], startId: null };
}

export function stateById(doc: Doc, id: string): State | undefined {
  return doc.states.find((s) => s.id === id);
}

export function transitionById(doc: Doc, id: string): Transition | undefined {
  return doc.transitions.find((t) => t.id === id);
}

export function isSelfLoop(t: Transition): boolean {
  return t.from === t.to;
}

export function uid(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += (b % 36).toString(36);
  return out;
}

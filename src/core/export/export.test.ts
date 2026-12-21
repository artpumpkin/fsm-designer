import { describe, expect, it } from "vitest";
import { EXAMPLES } from "../examples";
import { toJSON } from "../serialize";
import { exportSVG, labelTspans } from "./svg";
import { exportTikZ, texLabel } from "./tikz";

describe("exporters", () => {
  for (const e of EXAMPLES) {
    it(`SVG: ${e.id}`, () => {
      const { svg, width, height } = exportSVG(e.doc, { background: "#ffffff" });
      expect(width).toBeGreaterThan(0);
      expect(height).toBeGreaterThan(0);
      expect(svg).toMatchSnapshot();
    });
    it(`TikZ: ${e.id}`, () => {
      expect(exportTikZ(e.doc)).toMatchSnapshot();
    });
    it(`JSON: ${e.id}`, () => {
      expect(toJSON(e.doc)).toMatchSnapshot();
    });
  }

  it("crops to the diagram with padding and supports transparency", () => {
    const doc = { version: 1 as const, name: "", states: [{ id: "a", x: 1000, y: 1000, label: "", accepting: false }], transitions: [], startId: null };
    const { svg, width, height } = exportSVG(doc, { padding: 10, background: null });
    expect(width).toBe(76);
    expect(height).toBe(76);
    expect(svg).toContain('viewBox="962 962 76 76"');
    expect(svg).not.toContain("<rect");
  });

  it("escapes and formats labels", () => {
    expect(labelTspans("a<b")).toBe("a&lt;b");
    expect(labelTspans("q_1")).toContain('<tspan font-size="72%" dy="0.32em">1</tspan>');
    expect(texLabel("q_10")).toBe("$q_{10}$");
    expect(texLabel("\\alpha,b")).toBe("$\\alpha ,b$");
    expect(texLabel("50%")).toBe("$50\\%$");
    expect(texLabel("a_b")).toBe("$a\\_b$");
  });
});

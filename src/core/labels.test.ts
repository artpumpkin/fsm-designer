import { describe, expect, it } from "vitest";
import { EPSILON, greekify, measureLabel, parseSymbols, plainText, renderTokens, tokenizeInput } from "./labels";

describe("labels", () => {
  it("renders subscripts and Greek letters", () => {
    expect(renderTokens("q_0")).toEqual([{ text: "q", sub: false }, { text: "0", sub: true }]);
    expect(renderTokens("S_12x")).toEqual([{ text: "S", sub: false }, { text: "12", sub: true }, { text: "x", sub: false }]);
    expect(renderTokens("\\alpha_1")).toEqual([{ text: "α", sub: false }, { text: "1", sub: true }]);
    expect(greekify("\\Omega \\beta \\unknown")).toBe("Ω β \\unknown");
    expect(plainText("q_1")).toBe("q1");
    expect(renderTokens("a_b")).toEqual([{ text: "a_b", sub: false }]);
  });

  it("parses comma-separated symbols and ε-moves", () => {
    expect(parseSymbols("a,b")).toEqual(["a", "b"]);
    expect(parseSymbols(" 0 , 1 ,0")).toEqual(["0", "1"]);
    expect(parseSymbols("")).toEqual([EPSILON]);
    expect(parseSymbols("\\epsilon")).toEqual([EPSILON]);
    expect(parseSymbols("a,\\epsilon")).toEqual(["a", EPSILON]);
    expect(parseSymbols("ε")).toEqual([EPSILON]);
    expect(parseSymbols("a,,")).toEqual(["a"]);
    expect(parseSymbols("\\alpha")).toEqual(["α"]);
  });

  it("tokenizes input by separators or longest alphabet match", () => {
    expect(tokenizeInput("abba", ["a", "b"])).toEqual(["a", "b", "b", "a"]);
    expect(tokenizeInput("t e t", ["t", "e"])).toEqual(["t", "e", "t"]);
    expect(tokenizeInput("go,stop", ["go", "stop"])).toEqual(["go", "stop"]);
    expect(tokenizeInput("gostopx", ["go", "stop"])).toEqual(["go", "stop", "x"]);
    expect(tokenizeInput("", ["a"])).toEqual([]);
    expect(tokenizeInput("\\alpha\\beta", ["α", "β"])).toEqual(["α", "β"]);
  });

  it("estimates label width deterministically", () => {
    const a = measureLabel("q_0", 15);
    expect(a.width).toBeGreaterThan(measureLabel("q", 15).width);
    expect(measureLabel("mm", 10).width).toBeGreaterThan(measureLabel("ii", 10).width);
    expect(a.height).toBeCloseTo(18.75);
  });
});

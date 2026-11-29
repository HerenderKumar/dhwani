import { describe, expect, test } from "bun:test";
import { phoneticKey } from "../../src/names/phonetic";
import { nameSimilarity, prefixSimilarity } from "../../src/names/similarity";

const sim = (a: string, b: string) => nameSimilarity(phoneticKey(a), phoneticKey(b));

describe("nameSimilarity", () => {
  test("identical keys score 1", () => {
    expect(sim("Saurabh", "Sourabh")).toBe(1);
  });

  test("an empty key scores 0", () => {
    expect(nameSimilarity("", "sUrAb")).toBe(0);
    expect(nameSimilarity("", "")).toBe(0);
  });

  test("is the same in both directions", () => {
    expect(sim("Rahul", "Rohit")).toBe(sim("Rohit", "Rahul"));
  });

  test("one changed vowel is a small difference (Mohammad / Mohammed)", () => {
    expect(sim("Mohammad", "Mohammed")).toBeGreaterThanOrEqual(0.9);
  });

  test("an extra unspoken 'a' is a small difference (Gurpreet / गुरप्रीत)", () => {
    expect(sim("Gurpreet", "गुरप्रीत")).toBeGreaterThanOrEqual(0.9);
  });

  test("b and v are close (Bengali Sourav / Saurabh)", () => {
    expect(sim("Sourav", "Saurabh")).toBeGreaterThanOrEqual(0.9);
  });

  test("a misheard first letter still scores high (Nyaneshwar / Dnyaneshwar)", () => {
    expect(sim("Nyaneshwar", "Dnyaneshwar")).toBeGreaterThanOrEqual(0.85);
  });

  test("different names score low", () => {
    expect(sim("Rahul", "Rohit")).toBeLessThan(0.65);
    expect(sim("Priya", "Gupta")).toBeLessThan(0.4);
  });
});

describe("prefixSimilarity (short forms such as Harsh for Harshvardhan)", () => {
  const prefix = (a: string, b: string) => prefixSimilarity(phoneticKey(a), phoneticKey(b));

  test("a clean short form scores 0.8, never as high as a full match", () => {
    expect(prefix("Harsh", "Harshvardhan")).toBeCloseTo(0.8, 5);
  });

  test("works whichever side is shorter", () => {
    expect(prefix("Harshvardhan", "Harsh")).toBeCloseTo(0.8, 5);
  });

  test("ignores keys too short to mean anything", () => {
    expect(prefix("Ha", "Harshvardhan")).toBe(0);
  });

  test("a different start scores low", () => {
    expect(prefix("Vardhan", "Harshvardhan")).toBeLessThan(0.5);
  });

  test("keys of equal length are not short forms", () => {
    expect(prefix("Rahul", "Rahul")).toBe(0);
  });
});

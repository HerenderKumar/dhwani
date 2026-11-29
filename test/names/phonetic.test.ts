import { describe, expect, test } from "bun:test";
import { phoneticKey } from "../../src/names/phonetic";

function expectSameKey(...spellings: string[]) {
  const keys = spellings.map(phoneticKey);
  for (const key of keys) expect(key).toBe(keys[0]!);
  expect(keys[0]!.length).toBeGreaterThan(0);
}

describe("phoneticKey: spellings of one name share a key", () => {
  test("au / ou / o (Saurabh)", () => {
    expectSameKey("Saurabh", "Sourabh", "Sorabh", "सौरभ");
  });

  test("ee / i / e and sh / s (Shreya)", () => {
    expectSameKey("Shreya", "Shriya", "Sreya");
  });

  test("Marathi dny / gy / gn (Dnyaneshwar)", () => {
    expectSameKey("Dnyaneshwar", "Gyaneshwar", "Gnaneshwar", "ज्ञानेश्वर");
  });

  test("ksh / x (Lakshmi)", () => {
    expectSameKey("Lakshmi", "Laxmi", "लक्ष्मी");
  });

  test("oo / u and the final a (Pooja)", () => {
    expectSameKey("Pooja", "Puja", "पूजा");
  });

  test("doubled letters and aspirated sounds (Bhattacharya)", () => {
    expectSameKey("Bhattacharya", "Bhatacharya", "भट्टाचार्य");
  });

  test("z / j (Zaid)", () => {
    expectSameKey("Zaid", "Jaid", "ज़ैद");
  });

  test("w / v (Ashwin)", () => {
    expectSameKey("Ashwin", "Ashvin", "अश्विन");
  });

  test("ch and ai (Chaitanya)", () => {
    expectSameKey("Chaitanya", "चैतन्य");
  });

  test("ph / f (Farhan)", () => {
    expectSameKey("Farhan", "Pharhan", "फ़रहान");
  });

  test("ignores case and punctuation", () => {
    expectSameKey("Saurabh", "SAURABH", "saurabh,");
  });
});

describe("phoneticKey: different names keep different keys", () => {
  test("Rahul is not Rohit", () => {
    expect(phoneticKey("Rahul")).not.toBe(phoneticKey("Rohit"));
  });

  test("Amit is not Sumit", () => {
    expect(phoneticKey("Amit")).not.toBe(phoneticKey("Sumit"));
  });

  test("Prakash keeps p apart from f", () => {
    expect(phoneticKey("Prakash")).not.toBe(phoneticKey("Frakash"));
  });
});

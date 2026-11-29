import { describe, expect, test } from "bun:test";
import { devanagariToRoman } from "../../src/names/devanagari";

describe("devanagariToRoman", () => {
  test("drops the silent final 'a', the way Hindi is spoken", () => {
    expect(devanagariToRoman("सौरभ")).toBe("saurabh");
    expect(devanagariToRoman("अमित")).toBe("amit");
    expect(devanagariToRoman("ज़ैद")).toBe("jaid");
  });

  test("keeps the final 'a' after a consonant cluster", () => {
    expect(devanagariToRoman("भट्टाचार्य")).toBe("bhattaachaarya");
    expect(devanagariToRoman("मित्र")).toBe("mitra");
  });

  test("drops a silent 'a' in the middle of a word", () => {
    expect(devanagariToRoman("कमला")).toBe("kamlaa");
    expect(devanagariToRoman("फ़रहान")).toBe("pharhaan");
    expect(devanagariToRoman("कमलेश")).toBe("kamlesh");
  });

  test("keeps a middle 'a' when the next syllable lost its own 'a'", () => {
    expect(devanagariToRoman("समझ")).toBe("samajh");
    expect(devanagariToRoman("नमस्ते")).toBe("namaste");
  });

  test("a one-letter word keeps its 'a'", () => {
    expect(devanagariToRoman("न")).toBe("na");
  });

  test("uses vowel signs instead of the inherent 'a'", () => {
    expect(devanagariToRoman("पूजा")).toBe("puujaa");
    expect(devanagariToRoman("शर्मा")).toBe("sharmaa");
  });

  test("virama joins consonants without a vowel between them", () => {
    expect(devanagariToRoman("प्रिया")).toBe("priyaa");
  });

  test("writes ज्ञ the way it is spoken (gy), not letter by letter", () => {
    expect(devanagariToRoman("ज्ञानेश्वर")).toBe("gyaaneshvar");
  });

  test("anusvara becomes n and keeps the vowel before it", () => {
    expect(devanagariToRoman("संजय")).toBe("sanjay");
  });

  test("chandrabindu and nukta are dropped", () => {
    expect(devanagariToRoman("माँ")).toBe("maa");
    expect(devanagariToRoman("ज़ैद")).toBe("jaid");
  });

  test("standalone vowels", () => {
    expect(devanagariToRoman("ईशा")).toBe("iishaa");
    expect(devanagariToRoman("अजय")).toBe("ajay");
  });

  test("leaves Roman text and digits untouched", () => {
    expect(devanagariToRoman("Rahul ko 500")).toBe("Rahul ko 500");
    expect(devanagariToRoman("राहुल ko call")).toBe("raahul ko call");
    expect(devanagariToRoman("५००")).toBe("500");
  });
});

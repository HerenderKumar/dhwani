import { describe, expect, test } from "bun:test";
import { nameSpans, tokenize } from "../../src/names/transcript";

const romans = (text: string) => tokenize(text).map((t) => t.roman);
const spanTexts = (text: string) =>
  nameSpans(tokenize(text))
    .map((s) => s.tokens.map((t) => t.roman).join(" "))
    .sort();

describe("tokenize", () => {
  test("splits on spaces and punctuation and lowercases", () => {
    expect(romans("Sharma ji, 500 bhejo!")).toEqual(["sharma", "ji", "500", "bhejo"]);
  });

  test("converts Devanagari words to Roman", () => {
    expect(romans("राहुल को कॉल करो")).toEqual(["raahul", "ko", "kol", "karo"]);
  });

  test("keeps the original word for display", () => {
    expect(tokenize("Sharma ji")[0]!.text).toBe("Sharma");
  });

  test("treats every word for mother as one word, and the same for father", () => {
    const mother = ["Mummy", "maa", "Mom", "मम्मी", "माँ"].map((w) => romans(w)[0]);
    for (const m of mother) expect(m).toBe(mother[0]!);
    const father = ["Papa", "dad", "पापा"].map((w) => romans(w)[0]);
    for (const f of father) expect(f).toBe(father[0]!);
    expect(mother[0]).not.toBe(father[0]);
  });

  test("expands Mohd and Md to Mohammad", () => {
    expect(romans("Mohd Md. Imran")).toEqual(["mohammad", "mohammad", "imran"]);
  });
});

describe("nameSpans", () => {
  test("skips command words, particles and amounts", () => {
    expect(spanTexts("Sharma ji ko 500 bhejo")).toEqual(["ji", "sharma", "sharma ji"]);
  });

  test("a span never crosses a command word", () => {
    expect(spanTexts("Rahul ko call karo Priya")).toEqual(["priya", "rahul"]);
  });

  test("spans are at most four words long", () => {
    const spans = nameSpans(tokenize("a1 b2 c3 d4 e5 f6".replace(/\d/g, "x")));
    for (const s of spans) expect(s.tokens.length).toBeLessThanOrEqual(4);
  });

  test("ignores the message text after 'ki'", () => {
    expect(spanTexts("Shreya ko message karo ki Rahul aa raha hai")).toEqual(["shreya"]);
  });

  test("ignores the message text after 'that' in English", () => {
    expect(spanTexts("Message Chaitanya that Rahul is late")).toEqual(["chaitanya"]);
  });

  test("'ki' without a message word is not a message", () => {
    expect(spanTexts("Pooja ki mummy ko call karo")).toEqual(["mummy", "pooja"]);
  });

  test("English word order", () => {
    expect(spanTexts("Send 2000 to Harshvardhan")).toEqual(["harshvardhan"]);
  });

  test("Devanagari command", () => {
    expect(spanTexts("सौरभ को ५०० भेजो")).toEqual(["saurabh"]);
  });

  test("records where each span sits in the transcript", () => {
    const [span] = nameSpans(tokenize("Rahul ko call karo"));
    expect(span!.start).toBe(0);
    expect(span!.end).toBe(1);
    expect(span!.text).toBe("Rahul");
  });
});

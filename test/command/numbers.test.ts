import { describe, expect, test } from "bun:test";
import { tokenize } from "../../src/names/transcript";
import { HINDI_NUMBERS, englishWords, findAmounts, formatRupees, hindiWords, numberValue, pickAmount } from "../../src/command/numbers";

const amountOf = (text: string) => pickAmount(tokenize(text.replace(/(\d),(?=\d)/g, "$1")).map((t) => t.roman))?.value;

describe("number words", () => {
  test("the Hindi table has 1 to 99", () => {
    expect(HINDI_NUMBERS.length).toBe(100);
    expect(HINDI_NUMBERS[50]).toBe("pachaas");
    expect(HINDI_NUMBERS[99]).toBe("ninyaanve");
  });
  test("every Hindi number reads back as itself", () => {
    for (let n = 1; n <= 99; n++) expect(numberValue(HINDI_NUMBERS[n]!)).toBe(n);
  });
  test("other spellings by sound", () => {
    expect(numberValue("chalees")).toBe(40);
    expect(numberValue("biis")).toBe(20);
    expect(numberValue("tiin")).toBe(3);
    expect(numberValue("paach")).toBe(5);
  });
});

describe("amounts in commands", () => {
  const cases: [string, number | undefined][] = [
    ["Saurabh ko 500 rupaye bhejo", 500],
    ["Sharma ji ko 1,500 bhejo", 1500],
    ["Sharma ji ko ₹2,000 bhejo", 2000],
    ["Sharma ji ko paanch sau bhej do", 500],
    ["Sharmaji ko dedh hazaar bhej do", 1500],
    ["Ankit ko dhai sau rupaye bhejo", 250],
    ["saadhe teen sau bhejo", 350],
    ["sava do hazaar bhejo", 2250],
    ["paune do sau bhejo", 175],
    ["5 sau bhejo", 500],
    ["2 hazaar 500 bhejo", 2500],
    ["do hazaar paanch sau bhejo", 2500],
    ["Priya ko two thousand bhejo", 2000],
    ["two thousand five hundred", 2500],
    ["twenty five rupees", 25],
    ["fifteen hundred", 1500],
    ["one lakh", 100000],
    ["Sharma ji ko do lakh bhejo", 200000],
    ["Priya ko pachaas bhejo", 50],
    ["Ankit ko 500, sorry, 600 bhejo", 600],
    ["शर्मा जी को five hundred भेजो", 500],
    ["शर्मा जी को पाँच सौ भेजो", 500],
    ["प्रिया को डेढ़ हज़ार भेजो", 1500],
    ["Priya ko ५०० bhejo", 500],
    ["Sharma ji ko teen hazaar bhejo", 3000],
    ["sau rupaye bhejo", 100],
  ];
  for (const [text, expected] of cases) test(`${text} → ${expected}`, () => expect(amountOf(text)).toBe(expected));

  test("words that aren't amounts", () => {
    expect(amountOf("Raju ko call karo")).toBeUndefined();
    expect(amountOf("Sharma ji ko paise bhej do")).toBeUndefined(); // "do" in "bhej do" isn't 2
    expect(amountOf("ek baar call karo")).toBeUndefined();
    expect(amountOf("so call him")).toBeUndefined();
  });

  test("reports which words it used", () => {
    const words = tokenize("Gupta uncle ko paanch sau bhejo").map((t) => t.roman);
    expect(findAmounts(words)).toEqual([{ value: 500, start: 3, end: 5, strong: true }]);
  });
});

describe("amounts back into words", () => {
  test("Hindi", () => {
    expect(hindiWords(500)).toBe("paanch sau");
    expect(hindiWords(1500)).toBe("ek hazaar paanch sau");
    expect(hindiWords(250)).toBe("do sau pachaas");
    expect(hindiWords(100000)).toBe("ek lakh");
  });
  test("English", () => {
    expect(englishWords(2000)).toBe("two thousand");
    expect(englishWords(1525)).toBe("one thousand five hundred twenty-five");
    expect(englishWords(100000)).toBe("one lakh");
  });
  test("rupees with Indian grouping", () => {
    expect(formatRupees(1500)).toBe("₹1,500");
    expect(formatRupees(100000)).toBe("₹1,00,000");
  });
});

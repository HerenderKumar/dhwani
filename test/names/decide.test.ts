import { describe, expect, test } from "bun:test";
import { decide } from "../../src/names/decide";
import { buildIndex, findCandidates, type Contact } from "../../src/names/matcher";

const contacts = (...names: string[]): Contact[] =>
  names.map((name, i) => ({ id: `c${i}`, name }));

const decision = (transcript: string, ...names: string[]) =>
  decide(findCandidates(transcript, buildIndex(contacts(...names))));

const optionNames = (d: ReturnType<typeof decide>) =>
  "options" in d ? d.options.map((o) => o.contact.name).sort() : [];

describe("decide", () => {
  test("one clear match", () => {
    const d = decision("Saurabh ko 500 bhejo", "Sourabh", "Priya");
    expect(d.status).toBe("match");
    if (d.status === "match") expect(d.candidate.contact.name).toBe("Sourabh");
  });

  test("two equally good contacts: ask which one", () => {
    const d = decision("Rahul ko 500 bhejo", "Rahul Verma", "Rahul Office");
    expect(d.status).toBe("ask-which");
    expect(optionNames(d)).toEqual(["Rahul Office", "Rahul Verma"]);
  });

  test("asking which one leaves out weaker contacts", () => {
    const d = decision("Rahul ko 500 bhejo", "Rahul Verma", "Rahul Office", "Rohit");
    expect(optionNames(d)).toEqual(["Rahul Office", "Rahul Verma"]);
  });

  test("saying more of the name settles it", () => {
    const d = decision("Rahul office wale ko call karo", "Rahul Verma", "Rahul Office");
    expect(d.status).toBe("match");
    if (d.status === "match") expect(d.candidate.contact.name).toBe("Rahul Office");
  });

  test("a short form is only a suggestion", () => {
    const d = decision("Send 2000 to Harshvardhan", "Harsh", "Priya");
    expect(d.status).toBe("did-you-mean");
    expect(optionNames(d)).toEqual(["Harsh"]);
  });

  test("a close but unsure sound match is only a suggestion", () => {
    const d = decision("Verma ji ko call karo", "Sharma Ji Plumber");
    expect(d.status).toBe("did-you-mean");
    expect(optionNames(d)).toEqual(["Sharma Ji Plumber"]);
  });

  test("nothing close: no match", () => {
    expect(decision("Priya ko call karo", "Gupta Uncle").status).toBe("no-match");
  });

  test("no candidates: no match", () => {
    expect(decide([]).status).toBe("no-match");
  });
});

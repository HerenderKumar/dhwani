/**
 * The 20 test commands from the Nov 17 plan, against a contact book saved
 * the way that plan listed it. Extra spellings marked "guess" are what
 * Wispr might write; replace them with real Wispr output once recorded.
 */

import { describe, expect, test } from "bun:test";
import { decide, type Decision } from "../../src/names/decide";
import { buildIndex, findCandidates, type Contact } from "../../src/names/matcher";

const BOOK: Contact[] = [
  "Sourabh", "Shriya", "Mohd Imran", "Sharma Ji", "Raju Bhaiya", "Maa", "Papa",
  "Gupta Uncle", "Dnyaneshwar Patil", "Subbu", "Chaitanya", "Bhattacharya Sir",
  "Gurpreet Singh", "Harsh", "Rahul Verma", "Rahul Office", "Priya", "Ankit",
  "Kamal", "Pooja", "Sunny",
].map((name, i) => ({ id: `c${i}`, name }));

const index = buildIndex(BOOK);
const run = (transcript: string): Decision => decide(findCandidates(transcript, index));
const names = (d: Decision) =>
  d.status === "match" ? [d.candidate.contact.name] : "options" in d ? d.options.map((o) => o.contact.name).sort() : [];

type Case = [transcript: string, status: Decision["status"], contacts: string[]];

const CASES: Record<string, Case[]> = {
  "A. same name, different spellings": [
    ["Saurabh ko 500 rupaye bhejo", "match", ["Sourabh"]],
    ["Shreya ko message karo ki main late aaunga", "match", ["Shriya"]],
    ["Mohammad bhai ko 200 bhejo", "match", ["Mohd Imran"]],
    ["सौरभ को 500 रुपये भेजो", "match", ["Sourabh"]],
    ["Muhammad bhai ko 200 bhejo", "match", ["Mohd Imran"]], // guess
  ],
  "B. titles and family words": [
    ["Sharma ji ko 1000 rupaye bhej do", "match", ["Sharma Ji"]],
    ["Raju bhaiya ko call lagao", "match", ["Raju Bhaiya"]],
    ["Mummy ko message karo ki khana kha liya", "match", ["Maa"]],
    ["Gupta uncle ko paanch sau bhejo", "match", ["Gupta Uncle"]],
    ["Sharmaji ko 1000 rupaye bhej do", "match", ["Sharma Ji"]], // guess
    ["Raju bhaiyya ko call lagao", "match", ["Raju Bhaiya"]], // guess
  ],
  "C. regional names": [
    ["Dnyaneshwar ko call karo", "match", ["Dnyaneshwar Patil"]],
    ["Gyaneshwar ko call karo", "match", ["Dnyaneshwar Patil"]], // guess
    ["ज्ञानेश्वर को कॉल करो", "match", ["Dnyaneshwar Patil"]], // guess
    ["Chaitanya ko message karo ki meeting cancel hai", "match", ["Chaitanya"]],
    ["Bhattacharya sir ko call karo", "match", ["Bhattacharya Sir"]],
    ["Bhatacharya sir ko call karo", "match", ["Bhattacharya Sir"]], // guess
    ["Gurpreet ko 750 bhejo", "match", ["Gurpreet Singh"]],
    ["Send 2000 to Harshvardhan", "did-you-mean", ["Harsh"]],
  ],
  "D. two contacts with the same name": [
    ["Rahul ko 500 bhejo", "ask-which", ["Rahul Office", "Rahul Verma"]],
    ["Rahul office wale ko call karo", "match", ["Rahul Office"]],
  ],
  "E. amounts in Hindi words": [
    ["Priya ko dedh hazaar bhejo", "match", ["Priya"]],
    ["Ankit ko dhai sau rupaye bhejo", "match", ["Ankit"]],
  ],
  "F. names that are also ordinary words": [
    ["Kamal ko call karo", "match", ["Kamal"]],
    ["Pooja ko message karo ki aaj ghar pe pooja hai", "match", ["Pooja"]],
    ["Sunny ko 100 bhejo", "match", ["Sunny"]],
  ],
};

describe("the 20 test commands", () => {
  for (const [group, cases] of Object.entries(CASES)) {
    describe(group, () => {
      for (const [transcript, status, expected] of cases) {
        test(`${transcript} → ${status} ${expected.join(" / ")}`, () => {
          const d = run(transcript);
          expect({ status: d.status, contacts: names(d) }).toEqual({ status, contacts: expected });
        });
      }
    });
  }

  test("Subramanian → Subbu is a nickname, not a sound match: never a wrong match", () => {
    // Needs the nickname from the variant generator (next step).
    const d = run("Subramanian ko 300 bhejo");
    expect(d.status).not.toBe("match");
    expect(d.status).not.toBe("ask-which");
  });
});

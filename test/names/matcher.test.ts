import { describe, expect, test } from "bun:test";
import { buildIndex, findCandidates, type Contact } from "../../src/names/matcher";

const contacts = (...names: string[]): Contact[] =>
  names.map((name, i) => ({ id: `c${i}`, name }));

function top(transcript: string, book: Contact[]) {
  return findCandidates(transcript, buildIndex(book))[0];
}

describe("findCandidates", () => {
  test("finds a contact saved with a different spelling", () => {
    const best = top("Saurabh ko 500 rupaye bhejo", contacts("Priya", "Sourabh"));
    expect(best?.contact.name).toBe("Sourabh");
    expect(best?.similarity).toBe(1);
    expect(best?.span.text).toBe("Saurabh");
  });

  test("reads a Devanagari transcript", () => {
    expect(top("सौरभ को ५०० भेजो", contacts("Priya", "Sourabh"))?.contact.name).toBe("Sourabh");
  });

  test("matches a contact saved with a title and a job", () => {
    const best = top("Sharma ji ko 1000 rupaye bhej do", contacts("Rahul", "Sharma Ji Plumber"));
    expect(best?.contact.name).toBe("Sharma Ji Plumber");
    expect(best?.similarity).toBe(1);
  });

  test("handles Wispr joining or misspelling 'ji'", () => {
    const book = contacts("Rahul", "Sharma Ji Plumber");
    for (const transcript of ["Sharmaji ko 1000 bhejo", "Sharma G ko 1000 bhejo"]) {
      const best = top(transcript, book);
      expect(best?.contact.name).toBe("Sharma Ji Plumber");
      expect(best?.similarity).toBeGreaterThanOrEqual(0.9);
    }
  });

  test("a title on its own does not match a contact", () => {
    const found = findCandidates("Verma ji ko call karo", buildIndex(contacts("Sharma Ji Plumber")));
    for (const c of found) expect(c.similarity).toBeLessThan(0.85);
  });

  test("a contact saved only as a title still matches", () => {
    expect(top("Bhaiya ko call karo", contacts("Rahul", "Bhaiya"))?.contact.name).toBe("Bhaiya");
  });

  test("matches a different word for the same relation", () => {
    const best = top("Mummy ko message karo ki khana kha liya", contacts("Maa", "Papa"));
    expect(best?.contact.name).toBe("Maa");
    expect(best?.similarity).toBe(1);
  });

  test("matches an abbreviated saved name", () => {
    const best = top("Mohammad bhai ko 200 bhejo", contacts("Mohd Imran", "Priya"));
    expect(best?.contact.name).toBe("Mohd Imran");
    expect(best?.similarity).toBe(1);
  });

  test("returns at most 3 candidates, best first", () => {
    const found = findCandidates(
      "Rahul ko call karo",
      buildIndex(contacts("Rahul A", "Rahul B", "Rahul C", "Rahul D", "Rohit")),
    );
    expect(found.length).toBe(3);
    for (let i = 1; i < found.length; i++) {
      expect(found[i - 1]!.score).toBeGreaterThanOrEqual(found[i]!.score);
    }
  });

  test("two contacts with the same first name tie", () => {
    const [a, b] = findCandidates("Rahul ko 500 bhejo", buildIndex(contacts("Rahul Verma", "Rahul Office")));
    expect(a!.similarity).toBe(1);
    expect(b!.similarity).toBe(1);
    expect(a!.score).toBe(b!.score);
  });

  test("matching more of a contact's name ranks higher", () => {
    const [a, b] = findCandidates(
      "Rahul office wale ko call karo",
      buildIndex(contacts("Rahul Verma", "Rahul Office")),
    );
    expect(a!.contact.name).toBe("Rahul Office");
    expect(a!.score).toBeGreaterThan(b!.score);
  });

  test("a short form is found but scored as a short form", () => {
    const best = top("Send 2000 to Harshvardhan", contacts("Harsh", "Priya"));
    expect(best?.contact.name).toBe("Harsh");
    expect(best?.how).toBe("short-form");
    expect(best?.similarity).toBeCloseTo(0.8, 5);
  });

  test("uses extra names stored on a contact", () => {
    const book: Contact[] = [{ id: "s", name: "Subbu", aliases: ["Subramanian"] }];
    const best = top("Subramanian ko 300 bhejo", book);
    expect(best?.contact.name).toBe("Subbu");
    expect(best?.similarity).toBe(1);
    expect(best?.alias).toBe("Subramanian");
  });

  test("leaves out contacts that sound nothing alike", () => {
    expect(findCandidates("Priya ko call karo", buildIndex(contacts("Gupta Uncle")))).toEqual([]);
  });
});

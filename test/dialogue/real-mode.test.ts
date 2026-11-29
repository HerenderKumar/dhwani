/** Real mode: real UPI app, real calls and WhatsApp. Demo mode is in acceptance.test.ts. */
import { describe, expect, test } from "bun:test";
import { DEMO_CONTACTS, type AppContact } from "../../src/dialogue/contacts";
import { initialState, makeEnv, step, type Event, type State } from "../../src/dialogue/machine";

const contacts: AppContact[] = DEMO_CONTACTS.map((c) =>
  c.name === "Sharma Ji" ? { ...c, upiId: "sharma.ji@okaxis" } : ["Raju Bhaiya", "Shriya"].includes(c.name) ? { ...c, phone: "+91 98111 22334" } : c,
);
const env = makeEnv(contacts, { real: true, testCap: 10 });
const run = (...events: (Event | string)[]): State =>
  events.reduce<State>((s, e) => step(s, typeof e === "string" ? { type: "transcript", text: e } : e, env), initialState());
const where = (s: State) => [s.screen.kind, s.reply?.id];

describe("real payments", () => {
  test("tap opens the UPI app; back in Dhwani, the user says if it went through", () => {
    let s = run("Sharma ji ko 5 rupaye bhejo");
    expect(where(s)).toEqual(["confirm", "R1"]);
    s = step(s, { type: "confirmTap" }, env);
    expect(s.screen).toMatchObject({ kind: "handoff", real: true });
    expect(step(s, { type: "handoffDone", ref: "SN1" }, env)).toBe(s); // no mock success in real mode
    s = step(s, { type: "returnedFromUpi" }, env);
    expect(where(s)).toEqual(["paidCheck", "R29"]);
    s = step(s, { type: "transcript", text: "haan" }, env);
    expect(s.screen).toMatchObject({ kind: "done", reported: true, ref: "" });
    expect(s.reply!.card).toBe("Aapke UPI app ke hisaab se Sharma Ji ko ₹5 bhej diye. History UPI app mein dekhein.");
  });

  test("not paid: offer to try again", () => {
    let s = run("Sharma ji ko 5 rupaye bhejo", { type: "confirmTap" }, { type: "returnedFromUpi" }, { type: "paidAnswer", paid: false });
    expect(where(s)).toEqual(["upiRetry", "R32"]);
    s = step(s, { type: "retryUpi" }, env);
    expect(s.screen).toMatchObject({ kind: "handoff", real: true });
  });

  test("UPI app didn't open", () => {
    expect(where(run("Sharma ji ko 5 rupaye bhejo", { type: "confirmTap" }, { type: "upiDidNotOpen" }))).toEqual(["upiRetry", "R31"]);
  });

  test("a spoken yes never pays", () => {
    expect(where(run("Sharma ji ko 5 rupaye bhejo", "haan"))).toEqual(["confirm", "R2"]);
  });

  test("contact with no UPI ID", () => {
    expect(where(run("Priya ko 5 rupaye bhejo"))).toEqual(["needDetail", "R27"]);
  });

  test("testing cap", () => {
    const s = run("Sharma ji ko 500 bhejo");
    expect(where(s)).toEqual(["home", "R28"]);
    expect(s.reply!.card).toBe("Testing ke dauraan ek baar mein ₹10 se zyada nahi bhej sakte.");
  });
});

describe("real calls and WhatsApp", () => {
  test("a spoken yes shows a button, because only a tap can open the phone app", () => {
    let s = run("Raju bhaiya ko call karo", "haan");
    expect(where(s)).toEqual(["launch", "R23"]);
    s = step(s, { type: "launched" }, env);
    expect(s.screen).toMatchObject({ kind: "done", real: true });
    expect(s.reply!.id).toBe("R20");
  });

  test("tapping the confirm button opens WhatsApp directly", () => {
    const s = run("Shreya ko message karo ki main late aaunga", { type: "confirmTap" });
    expect(where(s)).toEqual(["done", "R25"]);
  });

  test("never calls a made-up demo number", () => {
    expect(where(run("Kamal ko call karo"))).toEqual(["needDetail", "R33"]);
  });

  test("'nahi' on the launch button cancels", () => {
    expect(where(run("Raju bhaiya ko call karo", "haan", "nahi"))).toEqual(["home", "R17"]);
  });
});

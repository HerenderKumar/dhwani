/**
 * The acceptance table from the spec: every transcript gives exactly one
 * screen and reply. Plus the four journeys, step by step.
 */
import { describe, expect, test } from "bun:test";
import { DEMO_CONTACTS } from "../../src/dialogue/contacts";
import { initialState, makeEnv, step, type Event, type State } from "../../src/dialogue/machine";

const env = makeEnv(DEMO_CONTACTS);
const run = (...events: (Event | string)[]): State =>
  events.reduce<State>((s, e) => step(s, typeof e === "string" ? { type: "transcript", text: e } : e, env), initialState());

function summary(s: State) {
  const sc = s.screen;
  const draft = "draft" in sc ? sc.draft : undefined;
  return {
    screen: sc.kind,
    contact: draft?.contact?.name,
    action: draft?.action,
    amount: draft?.amount,
    message: draft?.messageText,
    options: sc.kind === "choose" ? sc.options.map((o) => o.name).sort() : sc.kind === "checkName" ? [sc.option.name] : undefined,
    reply: s.reply?.id,
  };
}

type Row = [string, Partial<ReturnType<typeof summary>>];
const ROWS: Row[] = [
  ["Saurabh ko 500 rupaye bhejo", { screen: "confirm", contact: "Sourabh", action: "pay", amount: 500, reply: "R1" }],
  ["सौरभ को 500 रुपये भेजो", { screen: "confirm", contact: "Sourabh", amount: 500, reply: "R1" }],
  ["Sharmaji ko dedh hazaar bhej do", { screen: "confirm", contact: "Sharma Ji", amount: 1500, reply: "R1" }],
  ["Shreya ko message karo ki main late aaunga", { screen: "confirm", contact: "Shriya", action: "message", message: "main late aaunga", reply: "R4" }],
  ["Mummy ko message karo ki khana kha liya", { screen: "confirm", contact: "Maa", message: "khana kha liya", reply: "R4" }],
  ["Aai ko call karo", { screen: "confirm", contact: "Maa", action: "call", reply: "R3" }],
  ["Gyaneshwar ko call karo", { screen: "confirm", contact: "Dnyaneshwar Patil", action: "call", reply: "R3" }],
  ["Bhatacharya sir ko call karo", { screen: "confirm", contact: "Bhattacharya Sir", reply: "R3" }],
  ["Jeeshan ko call karo", { screen: "confirm", contact: "Zeeshan Khan", reply: "R3" }],
  ["Bikash ko 300 bhejo", { screen: "confirm", contact: "Vikas", amount: 300, reply: "R1" }],
  ["Subramanian ko 300 bhejo", { screen: "confirm", contact: "Subbu", amount: 300, reply: "R1" }],
  ["Rahul ko 500 bhejo", { screen: "choose", options: ["Rahul Office", "Rahul Verma"], reply: "R5" }],
  ["Rahul office wale ko call karo", { screen: "confirm", contact: "Rahul Office", action: "call", reply: "R3" }],
  ["Send 2000 to Harshvardhan", { screen: "checkName", options: ["Harsh"], reply: "R6" }],
  ["Bablu ko call karo", { screen: "pick", reply: "R7" }],
  ["Pooja ko message karo ki aaj ghar pe pooja hai", { screen: "confirm", contact: "Pooja", message: "aaj ghar pe pooja hai", reply: "R4" }],
  ["Kamal ko call karo", { screen: "confirm", contact: "Kamal", action: "call", reply: "R3" }],
  ["Ankit ko dhai sau rupaye bhejo", { screen: "confirm", contact: "Ankit", amount: 250, reply: "R1" }],
  ["Priya ko two thousand bhejo", { screen: "confirm", contact: "Priya", amount: 2000, reply: "R1" }],
  ["शर्मा जी को five hundred भेजो", { screen: "confirm", contact: "Sharma Ji", amount: 500, reply: "R1" }],
  ["umm Rahul ko, nahi nahi, Priya ko 200 bhejo", { screen: "confirm", contact: "Priya", amount: 200, reply: "R1" }],
  ["Raju ko call karo Priya ko 200 bhejo", { screen: "confirm", contact: "Raju Bhaiya", action: "call", reply: "R14+R3" }],
  ["Raju ko kal karo", { screen: "confirm", contact: "Raju Bhaiya", action: "call", reply: "R3" }],
  ["Priya ko kal 500 bhejo", { screen: "confirm", contact: "Priya", amount: 500, reply: "R15" }],
  ["Sharma ji", { screen: "askAction", contact: "Sharma Ji", reply: "R11" }],
  ["Sharma ji ko paise bhejo", { screen: "askAmount", contact: "Sharma Ji", reply: "R8" }],
  ["Sharma ji ko teen hazaar bhejo", { screen: "confirm", contact: "Sharma Ji", amount: 3000, reply: "R1" }],
  ["", { screen: "home", reply: "R12" }],
];

describe("acceptance table", () => {
  for (const [text, expected] of ROWS) {
    test(`${text || "(empty)"} → ${expected.screen} ${expected.reply}`, () => expect(summary(run(text))).toMatchObject(expected));
  }
});

describe("journeys", () => {
  test("A: send money, with the UPI hand-off", () => {
    let s = run("Sharma ji ko paanch sau bhej do");
    expect(s.reply!.speech).toBe("Sharma Ji ko paanch sau rupaye bhejun?");
    s = step(s, { type: "transcript", text: "haan" }, env);
    expect([s.screen.kind, s.reply!.id, s.pulse]).toEqual(["confirm", "R2", true]); // a spoken yes never sends money
    s = step(s, { type: "confirmTap" }, env);
    expect([s.screen.kind, s.reply!.id]).toEqual(["handoff", "R22"]);
    s = step(s, { type: "handoffDone", ref: "SN1234567890" }, env);
    expect([s.screen.kind, s.reply!.card]).toEqual(["done", "Sharma Ji ko ₹500 bhej diye."]);
    s = step(s, { type: "finish" }, env);
    expect(s.screen.kind).toBe("home");
  });

  test("B: two Rahuls, picked by voice", () => {
    let s = run("Rahul ko call karo");
    expect(s.reply!.card).toMatch(/^Kaun sa Rahul\? Rahul (Verma|Office) ya Rahul (Verma|Office)\?$/);
    s = step(s, { type: "transcript", text: "office wala" }, env);
    expect(summary(s)).toMatchObject({ screen: "confirm", contact: "Rahul Office", reply: "R3" });
    s = step(s, { type: "transcript", text: "haan" }, env);
    expect([s.screen.kind, s.reply!.card]).toEqual(["done", "Rahul Office ko call lag raha hai."]);
  });

  test("C: misspelled name in a message", () => {
    let s = run("Gyaneshwar ko message karo ki maal kal aayega");
    expect(summary(s)).toMatchObject({ contact: "Dnyaneshwar Patil", message: "maal kal aayega", reply: "R4" });
    s = step(s, { type: "transcript", text: "haan" }, env);
    expect(s.reply!.id).toBe("R21");
  });

  test("D: English, check name, then pay", () => {
    let s = run("Send 2000 to Harshvardhan");
    expect(s.reply!.card).toBe("Did you mean Harsh?");
    s = step(s, { type: "transcript", text: "yes" }, env);
    expect(s.reply!.card).toBe("Send ₹2,000 to Harsh?");
    expect(s.reply!.speech).toBe("Send two thousand rupees to Harsh?");
    s = step(s, { type: "confirmTap" }, env); // ₹2,000 isn't over the limit for a second check
    expect(s.reply!.id).toBe("R22");
  });
});

describe("when things go wrong", () => {
  test("big amount needs a second tap", () => {
    let s = run("Sharma ji ko teen hazaar bhejo", { type: "confirmTap" });
    expect([s.screen.kind, s.reply!.id]).toEqual(["confirm", "R9"]);
    s = step(s, { type: "confirmTap" }, env);
    expect(s.screen.kind).toBe("handoff");
  });

  test("over the limit is blocked", () => {
    expect(summary(run("Sharma ji ko do lakh bhejo"))).toMatchObject({ screen: "home", reply: "R10" });
  });

  test("'nahi, teen sau' changes the amount", () => {
    expect(summary(run("Priya ko 30 bhejo", "nahi, teen sau"))).toMatchObject({ screen: "confirm", contact: "Priya", amount: 300, reply: "R1" });
  });

  test("'nahi, Priya ko' changes the contact", () => {
    expect(summary(run("Pooja ko 200 bhejo", "nahi, Priya ko"))).toMatchObject({ contact: "Priya", amount: 200 });
  });

  test("'nahi' on the wrong contact opens the list without it", () => {
    const s = run("Kamal ko call karo", "nahi");
    expect(summary(s)).toMatchObject({ screen: "pick", reply: "R18" });
    expect(s.screen.kind === "pick" && s.screen.suggestions.some((c) => c.name === "Kamal")).toBe(false);
  });

  test("two unclear inputs show the buttons and list", () => {
    expect(summary(run("umm", "hmm"))).toMatchObject({ screen: "pick", reply: "R13" });
  });

  test("unclear answer to a yes/no question", () => {
    expect(run("Kamal ko call karo", "ek minute").reply!.id).toBe("R16");
  });

  test("cancel from anywhere", () => {
    expect(summary(run("Rahul ko 500 bhejo", "cancel"))).toMatchObject({ screen: "home", reply: "R17" });
    expect(summary(run("Rahul ko 500 bhejo", { type: "cancel" }))).toMatchObject({ screen: "home", reply: "R17" });
  });

  test("ask for the amount, then the amount", () => {
    expect(summary(run("Sharma ji ko paise bhejo", "dedh hazaar"))).toMatchObject({ screen: "confirm", amount: 1500, reply: "R1" });
  });

  test("ask for the action, then the action", () => {
    expect(summary(run("Sharma ji", "call"))).toMatchObject({ screen: "confirm", action: "call", reply: "R3" });
  });

  test("pick a contact by voice after no match", () => {
    expect(summary(run("Bablu ko call karo", "Raju bhaiya"))).toMatchObject({ screen: "confirm", contact: "Raju Bhaiya", action: "call" });
  });

  test("a new command over an open sheet starts again", () => {
    expect(summary(run("Rahul ko 500 bhejo", "Kamal ko call karo"))).toMatchObject({ contact: "Kamal", action: "call" });
  });
});

import { describe, expect, test } from "bun:test";
import { actionFromReply, chooseOption, classifyReply, parseCommand } from "../../src/command/parse";

describe("parseCommand", () => {
  test("payment with an amount", () => {
    const c = parseCommand("Sharma ji ko paanch sau bhej do");
    expect(c).toMatchObject({ action: "pay", amount: 500, lang: "hinglish", tomorrow: false, twoCommands: false });
    expect(c.heard).toBe("Sharma");
  });

  test("message text after ki is kept as typed", () => {
    const c = parseCommand("Imran ko message karo ki I'm running late");
    expect(c.action).toBe("message");
    expect(c.messageText).toBe("I'm running late");
    expect(c.nameText).toBe("Imran ko karo");
  });

  test("a name inside the message isn't searched", () => {
    const c = parseCommand("Pooja ko message karo ki aaj ghar pe pooja hai");
    expect(c.messageText).toBe("aaj ghar pe pooja hai");
    expect(c.nameText).toBe("Pooja ko karo");
  });

  test("English", () => {
    expect(parseCommand("Send 2000 to Harshvardhan")).toMatchObject({ action: "pay", amount: 2000, lang: "english", heard: "Harshvardhan" });
    expect(parseCommand("Call Raju bhaiya")).toMatchObject({ action: "call", lang: "english" });
  });

  test("Devanagari and mixed scripts", () => {
    expect(parseCommand("शर्मा जी को five hundred भेजो")).toMatchObject({ action: "pay", amount: 500, lang: "hinglish" });
    expect(parseCommand("ज्ञानेश्वर को कॉल करो")).toMatchObject({ action: "call" });
  });

  test("self-correction keeps the second name and amount", () => {
    const c = parseCommand("umm Rahul ko, nahi nahi, Priya ko 200 bhejo");
    expect(c).toMatchObject({ action: "pay", amount: 200 });
    expect(c.nameText).toBe("Priya ko");
    expect(parseCommand("Ankit ko 500, sorry, 600 bhejo").amount).toBe(600);
  });

  test("two commands: keeps the first", () => {
    const c = parseCommand("Raju ko call karo Priya ko 200 bhejo");
    expect(c).toMatchObject({ action: "call", twoCommands: true, amount: undefined });
    expect(c.nameText).toBe("Raju ko karo");
  });

  test("message plus bhej do is one command", () => {
    expect(parseCommand("Shriya ko message bhej do ki main aa raha hoon")).toMatchObject({ action: "message", twoCommands: false });
  });

  test("kal: call, or tomorrow", () => {
    expect(parseCommand("Raju ko kal karo")).toMatchObject({ action: "call", tomorrow: false });
    expect(parseCommand("Priya ko kal 500 bhejo")).toMatchObject({ action: "pay", amount: 500, tomorrow: true });
  });

  test("no action or no amount", () => {
    expect(parseCommand("Sharma ji")).toMatchObject({ action: undefined, nameText: "Sharma ji" });
    expect(parseCommand("Sharma ji ko paise bhejo")).toMatchObject({ action: "pay", amount: undefined });
    expect(parseCommand("Sharma ji ko 500")).toMatchObject({ action: "pay", amount: 500 });
  });

  test("noise", () => {
    expect(parseCommand("").hasContent).toBe(false);
    expect(parseCommand("umm hmm").hasContent).toBe(false);
    expect(parseCommand("haan Sharma ji ko 500 bhejo TV band karo")).toMatchObject({ action: "pay", amount: 500 });
    expect(parseCommand("Sharma ji ko, ji ko 500 bhejo").nameText).toBe("Sharma ji ko");
  });
});

describe("short answers", () => {
  test("yes, no, cancel", () => {
    expect(classifyReply("haan")).toEqual({ kind: "yes", rest: "" });
    expect(classifyReply("हाँ जी").kind).toBe("yes");
    expect(classifyReply("theek hai").kind).toBe("yes");
    expect(classifyReply("nahi, teen sau")).toEqual({ kind: "no", rest: "teen sau" });
    expect(classifyReply("नहीं").kind).toBe("no");
    expect(classifyReply("cancel").kind).toBe("cancel");
    expect(classifyReply("hmm ek minute").kind).toBe("other");
  });

  test("choosing an option", () => {
    const opts = ["Rahul Verma", "Rahul Office"];
    expect(chooseOption("doosra", opts)).toBe(1);
    expect(chooseOption("pehla wala", opts)).toBe(0);
    expect(chooseOption("office wala", opts)).toBe(1);
    expect(chooseOption("Varma", opts)).toBe(0);
    expect(chooseOption("Rahul", opts)).toBeUndefined();
  });

  test("naming an action", () => {
    expect(actionFromReply("call")).toBe("call");
    expect(actionFromReply("paise bhejo")).toBe("pay");
    expect(actionFromReply("message karo")).toBe("message");
    expect(actionFromReply("pata nahi")).toBeUndefined();
  });
});

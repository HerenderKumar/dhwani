import { describe, expect, test } from "bun:test";
import { buildUpiLink, isValidUpiId, parseUpiQr, telLink, whatsAppLink } from "../../src/dialogue/upi";

describe("UPI links", () => {
  test("a person-to-person payment link, with no merchant fields", () => {
    const link = buildUpiLink({ upiId: "sharma.ji@okaxis", name: "Sharma Ji", amount: 500 });
    expect(link).toBe("upi://pay?pa=sharma.ji@okaxis&pn=Sharma%20Ji&am=500.00&cu=INR&tn=Dhwani");
    expect(link).not.toContain("mc=");
    expect(link).not.toContain("tr=");
  });

  test("names are encoded, amounts have two decimals", () => {
    expect(buildUpiLink({ upiId: "raju@ybl", name: "Raju & Sons", amount: 1.5 })).toContain("pn=Raju%20%26%20Sons&am=1.50");
  });

  test("refuses bad input instead of guessing", () => {
    expect(() => buildUpiLink({ upiId: "9876543210", name: "X", amount: 1 })).toThrow();
    expect(() => buildUpiLink({ upiId: "x@ybl", name: "X", amount: 0 })).toThrow();
  });

  test("UPI ID format", () => {
    expect(isValidUpiId("priya.s@oksbi")).toBe(true);
    expect(isValidUpiId("9876543210@paytm")).toBe(true);
    expect(isValidUpiId("priya")).toBe(false);
    expect(isValidUpiId("a@b")).toBe(false);
  });

  test("reads a scanned UPI QR code", () => {
    expect(parseUpiQr("upi://pay?pa=priya.s@oksbi&pn=Priya%20Sharma&cu=INR")).toEqual({ upiId: "priya.s@oksbi", name: "Priya Sharma" });
    expect(parseUpiQr("UPI://pay?pa=raju@ybl")).toEqual({ upiId: "raju@ybl" });
    expect(parseUpiQr("raju@ybl")).toEqual({ upiId: "raju@ybl" });
    expect(parseUpiQr("https://example.com")).toBeUndefined();
  });

  test("call and WhatsApp links", () => {
    expect(telLink("+91 90000 00005")).toBe("tel:+919000000005");
    expect(whatsAppLink("+91 90000 00005", "main late aaunga")).toBe("https://wa.me/919000000005?text=main%20late%20aaunga");
  });
});

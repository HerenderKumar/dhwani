/**
 * UPI links (NPCI UPI Linking Specification): Dhwani never moves money.
 * It builds a `upi://pay` link and the user's own UPI app takes over,
 * asks for their PIN or fingerprint, and makes the payment.
 *
 * Person-to-person only: no `mc` (merchant code) or `tr` (merchant
 * transaction ref), so the payment never claims to be a merchant one.
 */

/** name@bank, as UPI IDs are written. */
const UPI_ID = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,63}$/;

export function isValidUpiId(id: string): boolean {
  return UPI_ID.test(id.trim());
}

/** Percent-encodes a value but keeps "@" readable, as UPI apps expect. */
function enc(value: string): string {
  return encodeURIComponent(value).replace(/%40/g, "@");
}

export interface UpiPayment {
  upiId: string;
  name: string;
  amount: number;
  note?: string;
}

/** upi://pay?pa=…&pn=…&am=500.00&cu=INR&tn=Dhwani */
export function buildUpiLink(p: UpiPayment): string {
  if (!isValidUpiId(p.upiId)) throw new Error(`Not a UPI ID: ${p.upiId}`);
  if (!(p.amount > 0)) throw new Error(`Bad amount: ${p.amount}`);
  const params = [
    `pa=${enc(p.upiId.trim())}`,
    `pn=${enc(p.name)}`,
    `am=${p.amount.toFixed(2)}`,
    "cu=INR",
    `tn=${enc(p.note ?? "Dhwani")}`,
  ];
  return `upi://pay?${params.join("&")}`;
}

/** Reads the UPI ID and name from a scanned UPI QR code, or undefined if it isn't one. */
export function parseUpiQr(text: string): { upiId: string; name?: string } | undefined {
  const trimmed = text.trim();
  if (!/^upi:\/\/pay\?/i.test(trimmed)) return isValidUpiId(trimmed) ? { upiId: trimmed } : undefined;
  const query = trimmed.slice(trimmed.indexOf("?") + 1);
  const params = new URLSearchParams(query);
  const upiId = params.get("pa")?.trim();
  if (!upiId || !isValidUpiId(upiId)) return undefined;
  const name = params.get("pn")?.trim();
  return name ? { upiId, name } : { upiId };
}

/** tel: link for a real call. */
export function telLink(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** WhatsApp link with the message filled in; WhatsApp still needs the user to tap Send. */
export function whatsAppLink(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

import { describe, expect, it } from "vitest";
import { detect, redact } from "../src/index.ts";

// All values here are fake.

const mask = (text: string) => redact(text, detect(text));

describe("an ID with a clear label is not hidden", () => {
  it.each([
    "Order ID 9876543210 cancel karo",
    "order id: 9876543210",
    "order id is 9876543210",
    "order #9876543210 nahi aaya",
    "ORDER NO. 9876543210",
    "mera order number 9876543210 hai",
    "booking id - 9876543210",
    "txn id 9876543210 failed",
    "transaction number 9876543210",
    "ticket no 8123456789 ka kya hua",
    "complaint number 7012345678 close kar do",
    "tracking id 9876543210",
    "ref no 9876543210",
    "AWB 9876543210 kahan hai",
    "PNR 8123456789 confirm hua?",
    "UTR 234567890124 check karo",
    "refund id 7281930465 bola tha",
    "शिकायत संख्या 8470012593 पर जवाब नहीं मिला",
    "UTR number 234567890124",
    "ऑर्डर आईडी 9876543210",
    "warranty claim #6677120943 rejected kyu kiya",
    "hotel booking ref 9780034156 shows 2 adults",
    "order_ref=9603318274",
    "pnr 6817720394 ka sms nahi aaya",
  ])("%s", (text) => {
    expect(mask(text)).toBe(text);
  });

  it.each([
    "Coupon HELLO2024X is not working",
    "coupon code HELLO2024X",
    "promo code: HELLO2024X",
    "use code HELLO2024X",
    "voucher HELLO2024X expire ho gaya",
    "model no HELLO2024X",
    "serial number HELLO2024X",
  ])("%s", (text) => {
    expect(mask(text)).toBe(text);
  });

  it.each(["My salary is 60000-80000 per month", "budget 65000 - 95000", "70000 90000 ke beech"])("%s", (text) => {
    expect(mask(text)).toBe(text);
  });
});

describe("personal data near an ID word is still hidden", () => {
  it.each([
    ["order ke liye 9876543210 pe call karo", "9876543210"],
    ["order 9876543210 pe bhejo", "9876543210"],
    ["order 9876543210 se kiya tha", "9876543210"],
    ["booking 9876543210 wale number se hai", "9876543210"],
    ["ticket 9876543210 call karo", "9876543210"],
    ["order 1234 9876543210", "9876543210"],
    ["order mera 9876543210", "9876543210"],
    ["booking 9876543210 ke naam se hai", "9876543210"],
    ["order number 9876543210 se kiya tha", "9876543210"],
    ["ref ABCDE1234F for tds", "ABCDE1234F"],
    ["application number ABCDE1234F", "ABCDE1234F"],
    ["order id 1234, number 9876543210", "9876543210"],
    ["order id bhul gaya 9876543210", "9876543210"],
    ["order id nahi hai 9876543210", "9876543210"],
    ["order id ya number 9876543210", "9876543210"],
    ["order id phone number 9876543210", "9876543210"],
    ["order ID / mobile: 9876543210", "9876543210"],
    ["order, number 9876543210", "9876543210"],
    ["order number, 9876543210", "9876543210"],
    ["order id\n9876543210", "9876543210"],
    ["order id 9876543210 pe call karo", "9876543210"],
    ["order id 9876543210 par whatsapp karna", "9876543210"],
    ["order number 9876543210 se register hai, mobile band hai", "9876543210"],
    ["order id 98765 43210", "98765 43210"],
    ["order id 98765-43210", "98765-43210"],
    ["order id +919876543210", "+919876543210"],
    ["order id 09876543210", "09876543210"],
    ["reorder id 9876543210", "9876543210"],
    ["customer id 9876543210", "9876543210"],
    ["registered number 9876543210", "9876543210"],
    ["refund number 9876543210", "9876543210"],
    ["delivery number 9876543210", "9876543210"],
    ["order id 1234567 9876543210", "9876543210"],
    ["ref no 234567890124 mera aadhaar hai", "234567890124"],
    ["order id 2345 6789 0124", "2345 6789 0124"],
    ["coupon ke liye ABCDE1234F", "ABCDE1234F"],
    ["coupon code nahi mila, ABCDE1234F", "ABCDE1234F"],
    ["coupon ABCDE1234F PAN pe hai", "ABCDE1234F"],
    ["transaction id 4111111111111111", "4111111111111111"],
    ["number 60001-80000", "60001-80000"],
    ["number 98765-43000", "98765-43000"],
  ])("%s", (text, secret) => {
    expect(mask(text)).not.toContain(secret);
  });

  it("hides the phone but not the order ID in one message", () => {
    expect(mask("order id 9876543210, phone 8765432109")).toBe("order id 9876543210, phone <PHONE_1>");
  });
});

it("stays hidden when the rest of the message talks about a phone", () => {
  for (const text of ["order number 9876543210 mera number hai", "mobile? order number 9876543210"]) {
    expect(mask(text)).not.toContain("9876543210");
  }
});

it("stays fast on a long text", () => {
  const text = `${"order id ".repeat(5000)}${"order no 9876543210 ".repeat(2000)}`;
  const start = performance.now();
  detect(text);
  expect(performance.now() - start).toBeLessThan(1000);
});

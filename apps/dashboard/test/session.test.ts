import { describe, expect, it } from "vitest";
import { getScale } from "../components/day-chart";
import { createLimiter, createSession, isSamePassword, isValidSession, SESSION_SECONDS } from "../lib/session";

const PASSWORD = "a-made-up-password";
const NOW = 1_800_000_000_000;

describe("session", () => {
  it("works until it ends", () => {
    const session = createSession(PASSWORD, NOW);
    expect(isValidSession(session, PASSWORD, NOW + 1000)).toBe(true);
    expect(isValidSession(session, PASSWORD, NOW + SESSION_SECONDS * 1000)).toBe(false);
  });

  it("stops working when the password changes", () => {
    expect(isValidSession(createSession(PASSWORD, NOW), "another-password", NOW)).toBe(false);
  });

  it("can't be made longer or made up", () => {
    const [end, signature] = createSession(PASSWORD, NOW).split(".");
    const later = String(Number(end) + 1);
    for (const fake of ["", ".", `${later}.${signature}`, `${end}.`, `${end}.abc`, `${end}`, `9e99.${signature}`]) {
      expect(isValidSession(fake, PASSWORD, NOW)).toBe(false);
    }
  });

  it("does not contain the password", () => {
    expect(createSession(PASSWORD, NOW)).not.toContain(PASSWORD);
  });
});

it("accepts only the right password", () => {
  expect(isSamePassword(PASSWORD, PASSWORD)).toBe(true);
  for (const wrong of ["", "a", `${PASSWORD} `, PASSWORD.toUpperCase()]) {
    expect(isSamePassword(wrong, PASSWORD)).toBe(false);
  }
});

it("makes everyone wait after 5 wrong passwords", () => {
  const limiter = createLimiter(5, 60_000);
  for (let i = 0; i < 4; i += 1) limiter.addWrong(NOW);
  expect(limiter.isBlocked(NOW)).toBe(false);
  limiter.addWrong(NOW);
  expect(limiter.isBlocked(NOW + 59_999)).toBe(true);
  expect(limiter.isBlocked(NOW + 60_000)).toBe(false);
});

it.each([[0, 1], [1, 1], [3, 5], [10, 10], [11, 20], [420, 500], [501, 1000]])(
  "uses an easy scale for %i requests",
  (max, scale) => expect(getScale(max)).toBe(scale),
);

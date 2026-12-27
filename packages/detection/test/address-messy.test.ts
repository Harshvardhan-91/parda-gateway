import { describe, expect, it } from "vitest";
import { detectAddress } from "../src/index.ts";

// All addresses here are made up.

const found = (text: string) => detectAddress(text).map((f) => text.slice(f.start, f.end));

describe("messy addresses that were missed", () => {
  it.each([
    [
      "Courier yahan bhejna: ",
      "Near Hanuman Mandir, Station Road, Darbhanga, Bihar 846004",
      ". Naam Sunil",
    ],
    ["mera add. ", "204 sai plaza,nr bus stand,nashik 422001", " h vaha bhejo"],
    ["sahi adress ", "Flat 19 Rose Apt, Park Circus,Kolkata17", " h"],
    ["deliver to ", "Near City Mall, MG Road, Pune 411001", ""],
    ["bhejo ", "nr bus stand, Nashik 422001", ""],
  ])("%s%s%s", (before, address, after) => {
    expect(found(before + address + after)).toEqual([address]);
  });
});

describe("still not an address", () => {
  it.each([
    "near the station there is a lot of traffic",
    "I live in Pune",
    "bus stand pe milte hain",
    "plaza mall me sale hai",
  ])("%s", (text) => {
    expect(found(text)).toEqual([]);
  });
});

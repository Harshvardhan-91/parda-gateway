export type EntityType = "PAN" | "PHONE" | "AADHAAR" | "EMAIL" | "UPI" | "CARD" | "NAME" | "ADDRESS";

/** Where personal data was found. Never holds the value itself, so it is safe to log. */
export type Finding = {
  type: EntityType;
  /** Position of the first character. */
  start: number;
  /** Position just after the last character. */
  end: number;
  /** Confidence from 0 to 1. */
  score: number;
};

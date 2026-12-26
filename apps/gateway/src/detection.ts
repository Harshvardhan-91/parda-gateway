import { createDetectWithNames, detect } from "@parda/detection";
import type { Detect } from "./chat.ts";

const { DETECTOR_URL = "http://127.0.0.1:8000", NAME_DETECTION } = process.env;

/** Names are checked unless someone clearly turns it off. */
export const checksNames = NAME_DETECTION !== "off";

export const detectFromSettings: Detect = checksNames ? createDetectWithNames(DETECTOR_URL) : detect;

/**
 * Allows a normal word to be joined to a number, as in "call karo9876543210". The word must be in
 * small letters, because capital letters make a code such as "ORD9876543210".
 * The length has a limit so that a very long word can't make the search slow.
 */
export const AFTER_JOINED_WORD = "(?<=(?<![A-Za-z0-9])[A-Z]?[a-z]{2,20})";

// The two standard tables of the Verhoeff checksum.

/** How to combine the running result with the next digit. */
const COMBINE = [
  "0123456789",
  "1234067895",
  "2340178956",
  "3401289567",
  "4012395678",
  "5987604321",
  "6598710432",
  "7659821043",
  "8765932104",
  "9876543210",
];

/** How to swap a digit, depending on its place in the number. */
const SWAP = [
  "0123456789",
  "1576283094",
  "5803796142",
  "8916043527",
  "9453126870",
  "4286573901",
  "2793806415",
  "7046913258",
];

/** Checks the last digit against the others. Expects only the digits 0 to 9. */
export function hasValidChecksum(digits: string): boolean {
  let result = 0;
  [...digits].reverse().forEach((digit, place) => {
    const swapped = Number(SWAP[place % 8]![Number(digit)]);
    result = Number(COMBINE[result]![swapped]);
  });
  return result === 0;
}

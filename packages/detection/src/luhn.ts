/** The Luhn checksum used by bank cards. Expects only the digits 0 to 9. */
export function passesLuhn(digits: string): boolean {
  let sum = 0;
  [...digits].reverse().forEach((character, place) => {
    let digit = Number(character);
    // From the right, double every second digit. If that gives more than 9, subtract 9.
    if (place % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  });
  return sum % 10 === 0;
}

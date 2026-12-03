// GS1 barcode validation: EAN-8, EAN-13 and UPC-A share one mod-10 check digit (weights alternate 1 and 3 from the right).

/** The mod-10 GS1 check digit for the first `n-1` digits, computed so the weighted sum ends in 0. */
function gs1CheckDigit(digits: string): number {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    // GS1: counting from the right of the data digits (the check digit itself is left out), the first digit has weight 3,
    // the next 1, and so on, whatever the length.
    const weight = (digits.length - i) % 2 === 1 ? 3 : 1;
    sum += Number(digits[i]) * weight;
  }
  return (10 - (sum % 10)) % 10;
}

/**
 * True for a valid EAN-8, EAN-13 or UPC-A code: digits only (spaces trimmed), correct length and a correct GS1
 * check digit. Otherwise false. No network or UI.
 */
export function isValidBarcode(code: string): boolean {
  const s = code.trim();
  if (!/^\d+$/.test(s)) return false;
  if (s.length !== 8 && s.length !== 12 && s.length !== 13) return false;
  const check = Number(s[s.length - 1]);
  return gs1CheckDigit(s.slice(0, -1)) === check;
}

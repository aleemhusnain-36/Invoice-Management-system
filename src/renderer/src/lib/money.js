const ones = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const tens = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function chunkWords(n) {
  if (n < 20) return ones[n];
  if (n < 100)
    return tens[Math.floor(n / 10)] + (n % 10 ? " " + ones[n % 10] : "");
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return ones[h] + " Hundred" + (r ? " " + chunkWords(r) : "");
  }
  if (n < 1_000_000) {
    const t = Math.floor(n / 1000);
    const r = n % 1000;
    return chunkWords(t) + " Thousand" + (r ? " " + chunkWords(r) : "");
  }
  const m = Math.floor(n / 1_000_000);
  const r = n % 1_000_000;
  return chunkWords(m) + " Million" + (r ? " " + chunkWords(r) : "");
}

/** Converts AED amount to formal words (Dirhams & Fils). */
export function amountToWordsAED(amount) {
  if (!Number.isFinite(amount) || amount < 0) return "Zero Dirhams Only";
  const fils = Math.round(amount * 100) % 100;
  const dirhams = Math.floor(amount + 1e-9);
  const dPart = chunkWords(dirhams) || "Zero";
  let s = dPart + " Dirham" + (dirhams === 1 ? "" : "s");
  if (fils > 0) {
    s += " and " + chunkWords(fils) + " Fils";
  }
  s += " Only";
  return s;
}

export function formatAED(n) {
  return (
    "AED " +
    n.toLocaleString("en-AE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

import { getDb } from "./database";

export function runAnalytics() {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT year, month,
        SUM(CASE WHEN transaction_kind='revenue' THEN amount ELSE 0 END) as rev,
        SUM(CASE WHEN transaction_kind='expense' THEN amount ELSE 0 END) as exp
       FROM transactions
       GROUP BY year, month
       ORDER BY year, month`,
    )
    .all();

  const revenueTrend = rows.map((r) => ({
    month: `${r.year}-${String(r.month).padStart(2, "0")}`,
    total: r.rev || 0,
  }));
  const expenseTrend = rows.map((r) => ({
    month: `${r.year}-${String(r.month).padStart(2, "0")}`,
    total: r.exp || 0,
  }));

  const amounts = db
    .prepare(
      `SELECT id, transaction_kind, amount, description FROM transactions WHERE transaction_kind IN ('revenue','expense')`,
    )
    .all();

  const vals = amounts.map((a) => a.amount).filter((a) => a > 0);
  const mean = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
  const variance =
    vals.length > 1
      ? vals.reduce((s, v) => s + (v - mean) * (v - mean), 0) /
        (vals.length - 1)
      : 0;
  const sd = Math.sqrt(variance) || 0;

  const unusual = [];
  for (const a of amounts) {
    if (sd > 0 && Math.abs(a.amount - mean) > 2.5 * sd) {
      unusual.push({
        id: a.id,
        kind: a.transaction_kind,
        amount: a.amount,
        description: a.description,
        reason: "Amount deviates significantly from historical mean (2.5σ)",
      });
    }
  }

  const revVals = revenueTrend.map((r) => r.total);
  let forecastNextMonth = null;
  if (revVals.length >= 2) {
    const n = revVals.length;
    const last = revVals[n - 1];
    const prev = revVals[n - 2];
    forecastNextMonth = last + (last - prev) * 0.5;
    if (forecastNextMonth < 0) forecastNextMonth = 0;
  } else if (revVals.length === 1) {
    forecastNextMonth = revVals[0];
  }

  return { revenueTrend, expenseTrend, unusual, forecastNextMonth };
}

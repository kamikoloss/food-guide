/**
 * 食べ物ごとの確率を、合計ちょうど total 個の整数に配分する（最大剰余法）。
 * 100種類の薄い裾を捨てるため、上位 maxKinds 種類だけで割り直す。
 */
export function allocate(probabilities, { total = 100, maxKinds = 8, temperature = 1 } = {}) {
  const top = Object.entries(probabilities)
    .filter(([, p]) => p > 0)
    .map(([name, p]) => ({ name, weight: p ** (1 / temperature) }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, maxKinds);
  const sum = top.reduce((s, x) => s + x.weight, 0);
  if (!sum) return [];

  const items = top.map(({ name, weight }) => {
    const exact = (weight / sum) * total;
    return { name, count: Math.floor(exact), rest: exact % 1 };
  });
  const left = total - items.reduce((s, x) => s + x.count, 0);
  [...items].sort((a, b) => b.rest - a.rest).slice(0, left).forEach((x) => x.count++);

  return items
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ name, count }) => ({ name, count }));
}

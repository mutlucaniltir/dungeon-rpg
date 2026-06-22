export const rollDie = (sides: number): number =>
  Math.floor(Math.random() * sides) + 1;

/**
 * Evaluate an inline expression like "1d20 + dex + prof" or "2d6 + 3".
 * Supports NdM dice, integer literals, and named modifiers from `mods`.
 */
export function evalExpr(
  expr: string,
  mods: Record<string, number>
): { total: number; detail: string } {
  const parts = expr.match(/[+-]?[^+-]+/g) || [];
  let total = 0;
  const detail: string[] = [];
  for (let raw of parts) {
    let p = raw.trim();
    let sign = 1;
    if (p[0] === "+") p = p.slice(1).trim();
    else if (p[0] === "-") {
      sign = -1;
      p = p.slice(1).trim();
    }
    let val = 0;
    let label = p;
    const dm = p.match(/^(\d*)d(\d+)$/i);
    if (dm) {
      const n = Number(dm[1] || 1);
      const s = Number(dm[2]);
      const rolls: number[] = [];
      for (let i = 0; i < n; i++) rolls.push(rollDie(s));
      val = rolls.reduce((a, b) => a + b, 0);
      label = `${p}[${rolls.join(",")}]`;
    } else if (/^\d+$/.test(p)) {
      val = Number(p);
    } else if (p.toLowerCase() in mods) {
      val = mods[p.toLowerCase()];
      label = `${p}(${val >= 0 ? "+" : ""}${val})`;
    } else {
      label = `${p}(0)`;
    }
    total += sign * val;
    detail.push((sign < 0 ? "−" : "") + label);
  }
  return { total, detail: detail.join(" + ") };
}

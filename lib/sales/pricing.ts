/** Return cents per m² using exact rational arithmetic and half-up rounding.
 * The reference floor is explicit; no pricing policy means no inferred price.
 */
export function floorPriceMinor(baseMajor: number, floor: number, policy: { referenceFloor: number; incrementBps: number; incrementsPerFloor: number }): number | null {
  if (!Number.isSafeInteger(baseMajor) || baseMajor <= 0 || !Number.isInteger(floor) || !Number.isInteger(policy.referenceFloor) || !Number.isInteger(policy.incrementBps) || policy.incrementBps < 0 || policy.incrementBps > 10000 || !Number.isInteger(policy.incrementsPerFloor) || policy.incrementsPerFloor < 1 || policy.incrementsPerFloor > 10) return null;
  const power = (floor - policy.referenceFloor) * policy.incrementsPerFloor;
  if (Math.abs(power) > 200) return null;
  const base = BigInt(10000), factor = BigInt(10000 + policy.incrementBps), exponent = BigInt(Math.abs(power));
  const numerator = BigInt(baseMajor) * BigInt(100) * (power >= 0 ? factor ** exponent : base ** exponent);
  const denominator = power >= 0 ? base ** exponent : factor ** exponent;
  const rounded = (numerator + denominator / BigInt(2)) / denominator;
  return rounded > BigInt(0) && rounded <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(rounded) : null;
}

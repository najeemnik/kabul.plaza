export function publicUnitPrice(input: { pricePerSqmMinor: number | null; pricePerSqm: number | null; floor: number }, project: { pricePerSqm: number }, policy: { referenceFloor: number; incrementBps: number; incrementsPerFloor: number } | null, floorPriceMinor: (base: number, floor: number, policy: { referenceFloor: number; incrementBps: number; incrementsPerFloor: number }) => number | null): number | null {
  return input.pricePerSqmMinor ?? (input.pricePerSqm != null && input.pricePerSqm > 0 ? input.pricePerSqm * 100 : policy ? floorPriceMinor(project.pricePerSqm, input.floor, policy) : null);
}
export function estimate(total: bigint, percent: number, months: number) {
  const down = (total * BigInt(percent) + BigInt(50)) / BigInt(100);
  const remaining = total - down;
  const monthly = (remaining + BigInt(Math.floor(months / 2))) / BigInt(months);
  const final = remaining - monthly * BigInt(months - 1);
  return { down, monthly, final };
}

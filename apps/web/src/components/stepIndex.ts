export const stepIndex = (current: number, delta: number, total: number) =>
  (((current + delta) % total) + total) % total

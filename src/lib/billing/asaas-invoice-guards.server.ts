// Provider amounts must already be expressed to the cent. Floating-point
// representation noise is acceptable, but strings and rounded offers are not.
export function paymentAmountCents(payment: { value?: number }): number | null {
  if (typeof payment.value !== "number" || !Number.isFinite(payment.value)) return null;
  const scaled = payment.value * 100;
  const cents = Math.round(scaled);
  return cents > 0 && Number.isSafeInteger(cents) && Math.abs(scaled - cents) < 0.000001
    ? cents : null;
}

export function validInvoiceDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const instant = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(instant.getTime()) && instant.toISOString().slice(0, 10) === value;
}

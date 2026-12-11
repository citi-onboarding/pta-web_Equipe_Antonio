const percentage = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

export function formatExceededPercent(basisPoints: number): string {
  return `${percentage.format(basisPoints / 100)}%`;
}

export function boardNotice(basisPoints: number | null): string {
  return basisPoints === null
    ? "Precisa da diretoria: o cliente está sem limite de crédito."
    : `Precisa da diretoria: passa ${formatExceededPercent(basisPoints)} do limite`;
}

/** Applies the API's integer ceiling rule to the example source. */
export function exampleCeiling(creditLimitCents: number, exceedsCents: number) {
  if (creditLimitCents <= 0)
    return { exceedsBasisPoints: null, withinApprovalCeiling: false };
  if (exceedsCents === 0)
    return { exceedsBasisPoints: 0, withinApprovalCeiling: true };
  const excess = BigInt(exceedsCents);
  const limit = BigInt(creditLimitCents);
  return {
    exceedsBasisPoints: Number((excess * 10_000n + limit - 1n) / limit),
    withinApprovalCeiling: excess * 5n <= limit,
  };
}

/** The finance ceiling: an excess of at most 20% of the credit limit. */
const approvalCeilingBasisPoints = 2_000;

/** Trust approval only when the API flag agrees with the domain ceiling. */
export function canApproveWithinCeiling(
  withinApprovalCeiling: boolean,
  exceedsBasisPoints: number | null,
): boolean {
  return (
    withinApprovalCeiling &&
    exceedsBasisPoints !== null &&
    exceedsBasisPoints <= approvalCeilingBasisPoints
  );
}

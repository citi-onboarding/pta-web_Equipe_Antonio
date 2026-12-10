export function customerSummaryFixture() {
  return {
    code: "EX-C-9001",
    companyName: "Obras Pitanga Ltda",
    cnpj: "12345678000190",
    city: "Recife",
    state: "PE",
    seller: "Marina Teixeira",
    status: "ATIVO",
  };
}

export function overdueReceivableFixture() {
  return {
    number: 901,
    amountCents: 600_000,
    dueOn: "2026-11-17",
    daysOverdue: 12,
  };
}

export function customerListItemFixture() {
  return { ...customerSummaryFixture(), hasOverdue: false };
}

export function customerRecordFixture() {
  return {
    ...customerSummaryFixture(),
    segment: "Construção",
    access: "FULL",
    titles: [],
    creditLimitCents: 5_000_000,
    openCents: 1_800_000,
    overdueCents: 600_000,
    availableCents: 2_600_000,
    overdueReceivables: [overdueReceivableFixture()],
    newOrder: { allowed: false, reasons: ["OVERDUE_RECEIVABLES"] },
    asOf: "2026-11-29",
    dataAsOf: "2026-11-29T13:00:00.000Z",
  };
}

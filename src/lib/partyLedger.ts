export type PartyLedgerRecord = {
  resource: string;
  payload: unknown;
};

export type PartyLedgerParty = { id: string; title: string };
export type PartyActivityRecord = PartyLedgerRecord & {
  id: string;
  title: string;
  createdAt: Date | string;
};

const number = (value: unknown) => Number(value) || 0;
const payloadOf = (record: PartyLedgerRecord) => record.payload as Record<string, unknown>;

export function matchesParty(record: PartyLedgerRecord, partyId: string, partyName: string) {
  const payload = payloadOf(record);
  return (
    payload.partyId === partyId ||
    String(payload.party || "")
      .trim()
      .toLowerCase() === partyName.trim().toLowerCase()
  );
}

export function groupPartyRecords<T extends PartyLedgerRecord>(
  parties: PartyLedgerParty[],
  records: T[],
) {
  const partyIds = new Set(parties.map((party) => party.id));
  const partiesByName = new Map<string, string[]>();
  for (const party of parties) {
    const name = party.title.trim().toLowerCase();
    const matches = partiesByName.get(name) || [];
    matches.push(party.id);
    partiesByName.set(name, matches);
  }

  const recordsByParty = new Map<string, T[]>();
  for (const record of records) {
    const payload = payloadOf(record);
    const matchingIds = new Set<string>();
    const partyId = String(payload.partyId || "");
    if (partyIds.has(partyId)) matchingIds.add(partyId);
    const partyName = String(payload.party || "")
      .trim()
      .toLowerCase();
    for (const id of partiesByName.get(partyName) || []) matchingIds.add(id);
    for (const id of matchingIds) {
      const group = recordsByParty.get(id) || [];
      group.push(record);
      recordsByParty.set(id, group);
    }
  }
  return recordsByParty;
}

export function formatPartyTransaction(record: PartyActivityRecord) {
  const payload = payloadOf(record);
  const total = number(payload.total ?? payload.amount);
  const statusText = String(payload.paymentStatus || "");
  const paidValue = payload.paid ?? payload.amountPaid ?? payload.amountReceived ?? payload.received;
  const hasPaidValue = paidValue !== undefined && paidValue !== null && paidValue !== "";
  const paid = hasPaidValue ? number(paidValue) : statusText.toLowerCase() === "paid" ? total : 0;
  const dueValue = payload.due ?? payload.balanceDue;
  const due = dueValue !== undefined && dueValue !== null && dueValue !== ""
    ? number(dueValue)
    : total > 0 ? Math.max(0, total - paid) : 0;
  const paymentStatus = due > 0.005
    ? paid > 0.005 || statusText.toLowerCase().includes("partial") ? "Partially Paid" : "Unpaid"
    : total > 0 || hasPaidValue || statusText.toLowerCase() === "paid"
      ? "Paid"
      : statusText || "Paid";
  const items = Array.isArray(payload.items) ? (payload.items as Record<string, unknown>[]) : [];
  const totalQuantity = items.reduce((sum, line) => sum + number(line.qty) + number(line.freeQty), 0);
  return {
    id: record.id,
    resource: record.resource,
    type:
      record.resource === "sale-invoices"
        ? "Sale"
        : record.resource === "sale-returns"
          ? "Sale Return"
          : record.resource === "purchase-bills"
            ? "Purchase"
            : record.resource === "expenses"
              ? "Expense"
            : record.resource === "purchase-returns"
              ? "Debit Note"
              : record.resource === "payment-out"
                ? "Payment Out"
                : "Payment In",
    number: String(payload.invoiceNo || payload.billNo || payload.expenseNo || payload.receiptNo || record.title),
    date: payload.date || record.createdAt,
    total: number(payload.total ?? payload.amount ?? payload.received),
    balance: due,
    name: items
      .map((line) => String(line.name || ""))
      .filter(Boolean)
      .join(", "),
    quantity: items.length ? totalQuantity.toLocaleString("en-IN") : "",
    pricePerUnit: items.length === 1 ? number(items[0].price) : 0,
    status: paymentStatus,
  };
}

// Positive means the party owes the business; negative means the business owes the party.
// Invoice due amounts are already reduced when a payment is allocated, so only unapplied
// advance payments should additionally affect the party ledger.
export function calculatePartyBalance(openingBalance: unknown, records: PartyLedgerRecord[]) {
  return (
    number(openingBalance) +
    records.reduce((balance, record) => {
      const payload = payloadOf(record);
      const due = number(payload.due);
      if (record.resource === "sale-invoices") return balance + due;
      if (record.resource === "sale-returns") return balance - (due || number(payload.total));
      if (record.resource === "purchase-bills") return balance - due;
      // A debit note is a purchase return. It offsets what the business owes the
      // supplier (or records the amount to be refunded), so it moves the payable
      // balance back towards zero.
      if (record.resource === "purchase-returns") return balance + (due || number(payload.total));
      if (record.resource === "payment-in") return balance - number(payload.advanceAmount);
      if (record.resource === "payment-out") return balance + number(payload.advanceAmount);
      return balance;
    }, 0)
  );
}

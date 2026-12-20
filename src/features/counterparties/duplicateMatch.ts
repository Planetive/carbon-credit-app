export type CounterpartyIdentity = {
  id: string;
  name: string;
  sector?: string | null;
  geography?: string | null;
  counterparty_type?: string | null;
};

export function normalizeCounterpartyName(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

export function findDuplicateCounterparties(
  name: string,
  rows: CounterpartyIdentity[],
): CounterpartyIdentity[] {
  const needle = normalizeCounterpartyName(name);
  if (!needle) return [];
  return rows.filter((row) => normalizeCounterpartyName(row.name) === needle);
}

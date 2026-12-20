import { useMemo, useState } from "react";
import type { CounterpartyOut } from "@/api/portfolio";
import { FieldLabel } from "./FieldHint";
import { FIELD_HELP } from "./fieldHelp";
import { controlClass } from "./ui";

export function SearchableCounterpartySelect({
  parties,
  value,
  onChange,
  disabled = false,
  id = "facility-counterparty",
}: {
  parties: CounterpartyOut[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  id?: string;
}) {
  const [query, setQuery] = useState("");
  const selected = parties.find((row) => row.id === value);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return parties;
    return parties.filter((row) => row.name.toLowerCase().includes(needle));
  }, [parties, query]);

  return (
    <div>
      <FieldLabel label="Counterparty" hint={FIELD_HELP.counterparty} htmlFor={id} />
      <input
        className={`${controlClass} mb-2`}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search counterparties"
        disabled={disabled}
        aria-label="Search counterparties"
      />
      <select
        id={id}
        className={controlClass}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        required
      >
        <option value="">Select a counterparty</option>
        {selected && !filtered.some((row) => row.id === selected.id) ? (
          <option value={selected.id}>{selected.name}</option>
        ) : null}
        {filtered.map((row) => (
          <option key={row.id} value={row.id}>{row.name}</option>
        ))}
      </select>
    </div>
  );
}

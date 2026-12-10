import { FormEvent, useEffect, useState } from "react";
import {
  ElectricityCheck,
  ElectricityRow,
  EnergyChecks,
  EquipmentRow,
  FuelRow,
  FuelSeriesCheck,
  MeterReadingRow,
  MeterRow,
  OperatingRow,
  createElectricity,
  createFuel,
  createMeterReading,
  createOperatingRecord,
  listElectricity,
  listEnergyChecks,
  listFuel,
  listMeterReadings,
  listOperatingRecords,
} from "./api";
import { monthPeriod, quantitySubmission } from "./rules";

const field = "rounded-md border border-input bg-background px-3 py-2";
const STATES = [
  "reported",
  "explicit_zero",
  "missing",
  "unknown",
  "not_applicable",
  "no_operation_confirmed",
  "token_unresolved",
] as const;
const QUALITIES = ["as_reported", "suspected_duplicate", "pending_review", "accepted"] as const;

function messageFrom(error: unknown): string {
  const raw = error instanceof Error ? error.message : "Utilities and energy could not be loaded.";
  try {
    const parsed = JSON.parse(raw) as { detail?: string | { msg?: string }[] };
    if (typeof parsed.detail === "string") return parsed.detail;
    if (Array.isArray(parsed.detail) && parsed.detail[0]?.msg) return parsed.detail[0].msg;
  } catch {
    // The response was already plain text.
  }
  return raw;
}

function shown(row: { quantity_state: string; quantity: string | null; unit: string | null }): string {
  if (row.quantity_state === "explicit_zero") return `0 ${row.unit || ""}`.trim();
  if (row.quantity_state === "reported") return `${row.quantity ?? ""} ${row.unit || ""}`.trim();
  return row.quantity_state.replace(/_/g, " ");
}

function measurement(form: FormData, prefix: string) {
  const state = String(form.get(`${prefix}_state`) || "missing");
  const quantity = String(form.get(`${prefix}_quantity`) || "");
  const unit = String(form.get(`${prefix}_unit`) || "");
  if (state === "reported" && !quantity.trim()) {
    return quantitySubmission({ state: "missing", quantity: "", unit: "" });
  }
  return quantitySubmission({ state, quantity, unit });
}

export default function UtilitiesEnergy({
  facilityId,
  canEdit,
  equipment,
  meters,
}: {
  facilityId: string;
  canEdit: boolean;
  equipment: EquipmentRow[];
  meters: MeterRow[];
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [month, setMonth] = useState("");
  const [equipmentId, setEquipmentId] = useState("");
  const [meterId, setMeterId] = useState("");
  const [fuel, setFuel] = useState<FuelRow[]>([]);
  const [electricity, setElectricity] = useState<ElectricityRow[]>([]);
  const [readings, setReadings] = useState<MeterReadingRow[]>([]);
  const [operating, setOperating] = useState<OperatingRow[]>([]);
  const [checks, setChecks] = useState<EnergyChecks>({ fuel: [], electricity: [] });
  const siteId = facilityId === "all" ? "" : facilityId;
  const siteEquipment = equipment.filter((row) => !siteId || row.facility_id === siteId);
  const siteMeters = meters.filter((row) => !siteId || row.facility_id === siteId);

  async function load(nextMonth = month, nextFacility = facilityId, nextEquipment = equipmentId, nextMeter = meterId) {
    let period: { period_start: string; period_end: string } | undefined;
    if (nextMonth) period = monthPeriod(nextMonth);
    const [fuelRows, electricityRows, readingRows, operatingRows, energyChecks] = await Promise.all([
      listFuel(nextFacility, period, nextEquipment, nextMeter),
      listElectricity(nextFacility, period, nextEquipment, nextMeter),
      listMeterReadings(nextFacility, period, nextMeter),
      listOperatingRecords(nextFacility, period, nextEquipment),
      listEnergyChecks(nextFacility, period),
    ]);
    setFuel(fuelRows);
    setElectricity(electricityRows);
    setReadings(readingRows);
    setOperating(operatingRows);
    setChecks(energyChecks);
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    load()
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [facilityId, month, equipmentId, meterId]);

  async function onFuel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      if (!siteId) throw new Error("Choose a site before adding a fuel record.");
      const period = monthPeriod(month);
      await createFuel({
        facility_id: siteId,
        equipment_id: String(form.get("equipment_id") || "") || null,
        meter_id: String(form.get("meter_id") || "") || null,
        ...period,
        source_series: String(form.get("source_series") || ""),
        fuel_code: String(form.get("fuel_code") || ""),
        fuel_name: String(form.get("fuel_name") || ""),
        fuel_family: String(form.get("fuel_family") || ""),
        record_class: String(form.get("record_class") || ""),
        energy_basis: String(form.get("energy_basis") || ""),
        volume: measurement(form, "volume"),
        mass: measurement(form, "mass"),
        calorific: measurement(form, "calorific"),
        energy: measurement(form, "energy"),
        source_reference: String(form.get("source_reference") || "") || null,
        remark: String(form.get("remark") || "") || null,
        quality_status: String(form.get("quality_status") || "as_reported"),
      });
      formElement.reset();
      await load();
    } catch (exc) {
      setFormError(messageFrom(exc));
    }
  }

  async function onElectricity(event: FormEvent<HTMLFormElement>, role: "purchased" | "onsite_generated" | "export") {
    event.preventDefault();
    setFormError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      if (!siteId) throw new Error("Choose a site before adding an electricity record.");
      const period = monthPeriod(month);
      const quantity = quantitySubmission({
        state: String(form.get("quantity_state") || ""),
        quantity: String(form.get("quantity") || ""),
        unit: String(form.get("unit") || ""),
      });
      await createElectricity({
        facility_id: siteId,
        equipment_id: String(form.get("equipment_id") || "") || null,
        meter_id: String(form.get("meter_id") || "") || null,
        ...period,
        source_series: String(form.get("source_series") || ""),
        electricity_role: role,
        reading_band: String(form.get("reading_band") || "total"),
        supplier: String(form.get("supplier") || "") || null,
        generation_source: String(form.get("generation_source") || "") || null,
        ...quantity,
        source_reference: String(form.get("source_reference") || "") || null,
        remark: String(form.get("remark") || "") || null,
        quality_status: String(form.get("quality_status") || "as_reported"),
      });
      formElement.reset();
      await load();
    } catch (exc) {
      setFormError(messageFrom(exc));
    }
  }

  async function onReading(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      if (!siteId) throw new Error("Choose a site before adding a meter reading.");
      const period = monthPeriod(month);
      const quantity = quantitySubmission({
        state: String(form.get("quantity_state") || ""),
        quantity: String(form.get("quantity") || ""),
        unit: String(form.get("unit") || ""),
      });
      await createMeterReading({
        facility_id: siteId,
        meter_id: String(form.get("meter_id") || ""),
        ...period,
        read_on: String(form.get("read_on") || ""),
        source_series: String(form.get("source_series") || ""),
        reading_band: String(form.get("reading_band") || "total"),
        ...quantity,
        source_reference: String(form.get("source_reference") || "") || null,
        remark: String(form.get("remark") || "") || null,
        quality_status: String(form.get("quality_status") || "as_reported"),
      });
      formElement.reset();
      await load();
    } catch (exc) {
      setFormError(messageFrom(exc));
    }
  }

  async function onOperating(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      if (!siteId) throw new Error("Choose a site before adding an operating record.");
      const period = monthPeriod(month);
      const quantity = quantitySubmission({
        state: String(form.get("quantity_state") || ""),
        quantity: String(form.get("quantity") || ""),
        unit: String(form.get("unit") || ""),
      });
      await createOperatingRecord({
        facility_id: siteId,
        equipment_id: String(form.get("equipment_id") || "") || null,
        meter_id: String(form.get("meter_id") || "") || null,
        ...period,
        source_series: String(form.get("source_series") || ""),
        record_kind: String(form.get("record_kind") || ""),
        ...quantity,
        source_reference: String(form.get("source_reference") || "") || null,
        remark: String(form.get("remark") || "") || null,
        quality_status: String(form.get("quality_status") || "as_reported"),
      });
      formElement.reset();
      await load();
    } catch (exc) {
      setFormError(messageFrom(exc));
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading utilities and energy…</p>;
  if (error) return <p className="text-sm text-destructive">{error}</p>;

  const purchased = electricity.filter((row) => row.electricity_role === "purchased");
  const generated = electricity.filter((row) => row.electricity_role === "onsite_generated");
  const exported = electricity.filter((row) => row.electricity_role === "export");

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-lg font-semibold">Filters</h3>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <label className="text-sm">
            <span className="mb-1 block text-muted-foreground">Reporting month</span>
            <input aria-label="Reporting month" type="month" className={field} value={month} onChange={(event) => setMonth(event.target.value)} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-muted-foreground">Equipment</span>
            <select aria-label="Equipment filter" className={field} value={equipmentId} onChange={(event) => setEquipmentId(event.target.value)}>
              <option value="">All equipment</option>
              {siteEquipment.map((row) => (
                <option key={row.id} value={row.id}>{row.name}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-muted-foreground">Meter</span>
            <select aria-label="Meter filter" className={field} value={meterId} onChange={(event) => setMeterId(event.target.value)}>
              <option value="">All meters</option>
              {siteMeters.map((row) => (
                <option key={row.id} value={row.id}>{row.name}</option>
              ))}
            </select>
          </label>
        </div>
      </section>
      {formError && <p className="text-sm text-destructive">{formError}</p>}
      <Checks fuel={checks.fuel} electricity={checks.electricity} />
      <FuelSection rows={fuel} canEdit={canEdit} equipment={siteEquipment} meters={siteMeters} onSubmit={onFuel} />
      <ElectricitySection title="Purchased electricity" rows={purchased} role="purchased" canEdit={canEdit} equipment={siteEquipment} meters={siteMeters} onSubmit={onElectricity} />
      <ElectricitySection title="On-site generation" rows={generated} role="onsite_generated" canEdit={canEdit} equipment={siteEquipment} meters={siteMeters} onSubmit={onElectricity} />
      <ElectricitySection title="Electricity exports" rows={exported} role="export" canEdit={canEdit} equipment={siteEquipment} meters={siteMeters} onSubmit={onElectricity} />
      <ReadingSection rows={readings} canEdit={canEdit} meters={siteMeters} onSubmit={onReading} />
      <OperatingSection rows={operating} canEdit={canEdit} equipment={siteEquipment} meters={siteMeters} onSubmit={onOperating} />
    </div>
  );
}

function Checks({ fuel, electricity }: { fuel: FuelSeriesCheck[]; electricity: ElectricityCheck[] }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h3 className="text-lg font-semibold">Data quality</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Separate source series stay separate. A difference is flagged and the reported value is left unchanged.
      </p>
      {fuel.length === 0 && electricity.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No reconciliation checks for this view.</p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {fuel.map((row, index) => (
            <li key={`fuel-${index}`}>
              Fuel {row.measurement} · {row.status.replace(/_/g, " ")} · combined total not calculated
            </li>
          ))}
          {electricity.map((row, index) => (
            <li key={`power-${index}`}>
              Electricity {row.reading_band.replace(/_/g, " ")} · {row.status.replace(/_/g, " ")}
              {row.register_delta ? ` · register change ${row.register_delta}` : ""}
              {row.readings_unchanged ? " · readings unchanged" : ""}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Links({ equipment, meters }: { equipment: EquipmentRow[]; meters: MeterRow[] }) {
  return (
    <>
      <select name="equipment_id" aria-label="Equipment" className={field}>
        <option value="">No equipment</option>
        {equipment.map((row) => (
          <option key={row.id} value={row.id}>{row.name}</option>
        ))}
      </select>
      <select name="meter_id" aria-label="Meter" className={field}>
        <option value="">No meter</option>
        {meters.map((row) => (
          <option key={row.id} value={row.id}>{row.name}</option>
        ))}
      </select>
    </>
  );
}

function FuelSection({
  rows,
  canEdit,
  equipment,
  meters,
  onSubmit,
}: {
  rows: FuelRow[];
  canEdit: boolean;
  equipment: EquipmentRow[];
  meters: MeterRow[];
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h3 className="text-lg font-semibold">Fuel records</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No fuel records for this view.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border text-sm">
          {rows.map((row) => (
            <li key={row.id} className="py-2">
              <span className="font-medium">{row.fuel_name}</span> · {row.source_series} · {row.fuel_family.replace(/_/g, " ")} · {row.record_class.replace(/_/g, " ")} · {row.energy_basis.replace(/_/g, " ")} · {row.quality_status.replace(/_/g, " ")}
              <span className="mt-1 block text-muted-foreground">
                Volume {shown(row.volume)} · Mass {shown(row.mass)} · Calorific value {shown(row.calorific)} · Energy {shown(row.energy)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={onSubmit}>
          <input name="source_series" required placeholder="Source series" aria-label="Fuel series" className={field} />
          <input name="fuel_code" required placeholder="Fuel code" aria-label="Fuel code" className={field} />
          <input name="fuel_name" required placeholder="Fuel name" aria-label="Fuel name" className={field} />
          <select name="fuel_family" aria-label="Fuel family" className={field}>
            <option value="natural_gas">Natural gas</option>
            <option value="diesel">Diesel</option>
            <option value="other">Other</option>
          </select>
          <select name="record_class" aria-label="Fuel record class" className={field}>
            <option value="consumption">Consumption</option>
            <option value="purchase">Purchase</option>
            <option value="stock_issued">Stock issued</option>
          </select>
          <select name="energy_basis" aria-label="Energy basis" className={field}>
            <option value="hhv_gcv">HHV / GCV</option>
            <option value="ncv">NCV</option>
            <option value="unknown">Unknown basis</option>
          </select>
          <Links equipment={equipment} meters={meters} />
          <Measure prefix="volume" label="Volume" />
          <Measure prefix="mass" label="Mass" />
          <Measure prefix="calorific" label="Calorific value" />
          <Measure prefix="energy" label="Energy" />
          <input name="source_reference" placeholder="Source reference" aria-label="Fuel source reference" className={field} />
          <input name="remark" placeholder="Remark" aria-label="Fuel remark" className={field} />
          <Quality />
          <button type="submit" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground md:col-span-2">
            Add fuel record
          </button>
        </form>
      )}
    </section>
  );
}

function Measure({ prefix, label }: { prefix: string; label: string }) {
  return (
    <>
      <select name={`${prefix}_state`} aria-label={`${label} state`} className={field} defaultValue="reported">
        {STATES.map((state) => (
          <option key={state} value={state}>{state.replace(/_/g, " ")}</option>
        ))}
      </select>
      <input name={`${prefix}_quantity`} placeholder={`${label} quantity`} aria-label={`${label} quantity`} className={field} />
      <input name={`${prefix}_unit`} placeholder={`${label} unit`} aria-label={`${label} unit`} className={`${field} md:col-span-2`} />
    </>
  );
}

function Quality() {
  return (
    <select name="quality_status" aria-label="Quality status" className={field}>
      {QUALITIES.map((status) => (
        <option key={status} value={status}>{status.replace(/_/g, " ")}</option>
      ))}
    </select>
  );
}

function ElectricitySection({
  title,
  rows,
  role,
  canEdit,
  equipment,
  meters,
  onSubmit,
}: {
  title: string;
  rows: ElectricityRow[];
  role: "purchased" | "onsite_generated" | "export";
  canEdit: boolean;
  equipment: EquipmentRow[];
  meters: MeterRow[];
  onSubmit: (event: FormEvent<HTMLFormElement>, role: "purchased" | "onsite_generated" | "export") => void;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h3 className="text-lg font-semibold">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No records for this view.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border text-sm">
          {rows.map((row) => (
            <li key={row.id} className="py-2">
              {row.source_series} · {row.reading_band.replace(/_/g, " ")} · {shown(row)} · {row.quality_status.replace(/_/g, " ")}
              {row.supplier ? ` · ${row.supplier}` : ""}
              {row.generation_source ? ` · ${row.generation_source}` : ""}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={(event) => onSubmit(event, role)}>
          <input name="source_series" required placeholder="Source series" aria-label={`${title} series`} className={field} />
          <select name="reading_band" aria-label={`${title} band`} className={field}>
            <option value="total">Total</option>
            <option value="on_peak">On peak</option>
            <option value="off_peak">Off peak</option>
          </select>
          <select name="quantity_state" aria-label={`${title} state`} className={field} defaultValue="reported">
            {STATES.map((state) => (
              <option key={state} value={state}>{state.replace(/_/g, " ")}</option>
            ))}
          </select>
          <input name="quantity" placeholder="Quantity" aria-label={`${title} quantity`} className={field} />
          <input name="unit" placeholder="Unit" aria-label={`${title} unit`} className={field} />
          <Links equipment={equipment} meters={meters} />
          <input name="supplier" placeholder="Supplier" aria-label={`${title} supplier`} className={field} />
          <input name="generation_source" placeholder="Generation source" aria-label={`${title} generation source`} className={field} />
          <input name="remark" placeholder="Remark" aria-label={`${title} remark`} className={field} />
          <Quality />
          <button type="submit" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground md:col-span-2">
            Add {title.toLowerCase()}
          </button>
        </form>
      )}
    </section>
  );
}

function ReadingSection({
  rows,
  canEdit,
  meters,
  onSubmit,
}: {
  rows: MeterReadingRow[];
  canEdit: boolean;
  meters: MeterRow[];
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h3 className="text-lg font-semibold">Meter register readings</h3>
      <p className="mt-2 text-sm text-muted-foreground">Cumulative readings stay separate from monthly totals.</p>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No meter readings for this view.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border text-sm">
          {rows.map((row) => (
            <li key={row.id} className="py-2">
              {row.read_on} · {row.source_series} · {row.reading_band.replace(/_/g, " ")} · {shown(row)} · {row.quality_status.replace(/_/g, " ")}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={onSubmit}>
          <select name="meter_id" required aria-label="Reading meter" className={field}>
            <option value="">Choose a meter</option>
            {meters.map((row) => (
              <option key={row.id} value={row.id}>{row.name}</option>
            ))}
          </select>
          <input name="read_on" required type="date" aria-label="Read on" className={field} />
          <input name="source_series" required placeholder="Source series" aria-label="Reading series" className={field} />
          <select name="reading_band" aria-label="Reading band" className={field}>
            <option value="total">Total</option>
            <option value="on_peak">On peak</option>
            <option value="off_peak">Off peak</option>
          </select>
          <select name="quantity_state" aria-label="Reading state" className={field} defaultValue="reported">
            {STATES.map((state) => (
              <option key={state} value={state}>{state.replace(/_/g, " ")}</option>
            ))}
          </select>
          <input name="quantity" placeholder="Quantity" aria-label="Reading quantity" className={field} />
          <input name="unit" placeholder="Unit" aria-label="Reading unit" className={field} />
          <input name="remark" placeholder="Remark" aria-label="Reading remark" className={field} />
          <Quality />
          <button type="submit" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground md:col-span-2">
            Add meter reading
          </button>
        </form>
      )}
    </section>
  );
}

function OperatingSection({
  rows,
  canEdit,
  equipment,
  meters,
  onSubmit,
}: {
  rows: OperatingRow[];
  canEdit: boolean;
  equipment: EquipmentRow[];
  meters: MeterRow[];
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h3 className="text-lg font-semibold">Steam and operating records</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No steam or operating records for this view.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border text-sm">
          {rows.map((row) => (
            <li key={row.id} className="py-2">
              {row.record_kind.replace(/_/g, " ")} · {row.source_series} · {shown(row)} · {row.quality_status.replace(/_/g, " ")}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={onSubmit}>
          <input name="source_series" required placeholder="Source series" aria-label="Operating series" className={field} />
          <select name="record_kind" aria-label="Operating record kind" className={field}>
            <option value="steam_generation">Steam generation</option>
            <option value="operating_hours">Operating hours</option>
          </select>
          <Links equipment={equipment} meters={meters} />
          <select name="quantity_state" aria-label="Operating state" className={field} defaultValue="reported">
            {STATES.map((state) => (
              <option key={state} value={state}>{state.replace(/_/g, " ")}</option>
            ))}
          </select>
          <input name="quantity" placeholder="Quantity" aria-label="Operating quantity" className={field} />
          <input name="unit" placeholder="Unit" aria-label="Operating unit" className={field} />
          <input name="remark" placeholder="Remark" aria-label="Operating remark" className={field} />
          <Quality />
          <button type="submit" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground md:col-span-2">
            Add steam or operating record
          </button>
        </form>
      )}
    </section>
  );
}

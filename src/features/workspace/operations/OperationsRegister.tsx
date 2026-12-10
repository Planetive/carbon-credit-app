import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useOrganization } from "@/contexts/OrganizationContext";
import { WORKSPACE_FACILITY_KEY, tenantStorageKey } from "@/utils/browserTenant";
import { FacilityRow, getCapabilities, listFacilities } from "../api";
import {
  EquipmentRow,
  MeterRow,
  StatusRow,
  StreamRow,
  addEquipmentStatus,
  createEquipment,
  createMeter,
  createStream,
  listEquipment,
  listEquipmentStatus,
  listMeters,
  listStreams,
} from "./api";
import ImportReview from "./ImportReview";
import ProductionMaterials from "./ProductionMaterials";
import UtilitiesEnergy from "./UtilitiesEnergy";
import { meterSubmission } from "./rules";

const CATEGORIES = [
  ["boiler", "Boiler"],
  ["gas_turbine", "Gas turbine"],
  ["generator", "Generator"],
  ["reactor", "Reactor"],
  ["crystallizer", "Crystallizer"],
  ["other", "Other"],
] as const;

const STATUSES = ["operating", "standby", "offline", "retired", "unknown"] as const;

function messageFrom(error: unknown): string {
  const raw = error instanceof Error ? error.message : "The register could not be loaded.";
  try {
    const parsed = JSON.parse(raw) as { detail?: string };
    if (typeof parsed.detail === "string") return parsed.detail;
  } catch {
    // The response was already plain text.
  }
  return raw;
}

export default function OperationsRegister() {
  const { currentOrganization } = useOrganization();
  const role = currentOrganization?.role || "viewer";
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [denied, setDenied] = useState(false);
  const [facilities, setFacilities] = useState<FacilityRow[]>([]);
  const [facilityId, setFacilityId] = useState("all");
  const [equipment, setEquipment] = useState<EquipmentRow[]>([]);
  const [meters, setMeters] = useState<MeterRow[]>([]);
  const [streams, setStreams] = useState<StreamRow[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [history, setHistory] = useState<StatusRow[]>([]);
  const [formError, setFormError] = useState("");
  const [unitUnknown, setUnitUnknown] = useState(false);
  const [view, setView] = useState<"equipment" | "production" | "utilities" | "import">("equipment");

  const canEdit = (["admin", "owner", "editor", "user"] as readonly string[]).includes(role);
  const siteId = facilityId === "all" ? "" : facilityId;

  async function load(nextFacility = facilityId) {
    const [sites, rows, tags, flows] = await Promise.all([
      listFacilities(),
      listEquipment(nextFacility),
      listMeters(nextFacility),
      listStreams(nextFacility),
    ]);
    setFacilities(sites.filter((site) => site.status === "active"));
    setEquipment(rows);
    setMeters(tags);
    setStreams(flows);
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getCapabilities()
      .then(async (capabilities) => {
        const entitled = capabilities.modules.some(
          (module) => module.code === "industrial_operations" && module.entitled && module.status === "active",
        );
        if (!entitled) {
          if (!cancelled) setDenied(true);
          return;
        }
        const stored = window.sessionStorage.getItem(tenantStorageKey(WORKSPACE_FACILITY_KEY)) || "all";
        if (!cancelled) setFacilityId(stored === "organization" ? "all" : stored);
        await load(stored === "organization" ? "all" : stored);
      })
      .catch((exc: unknown) => {
        if (!cancelled) setError(messageFrom(exc));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentOrganization?.id]);

  useEffect(() => {
    if (!selectedId) {
      setHistory([]);
      return;
    }
    listEquipmentStatus(selectedId)
      .then(setHistory)
      .catch((exc: unknown) => setFormError(messageFrom(exc)));
  }, [selectedId]);

  async function onEquipment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await createEquipment({
        facility_id: siteId,
        code: String(form.get("code") || ""),
        name: String(form.get("name") || ""),
        category: String(form.get("category") || ""),
        equipment_type: String(form.get("equipment_type") || ""),
        operating_status: String(form.get("operating_status") || ""),
        effective_on: String(form.get("effective_on") || ""),
        source_reference: String(form.get("source_reference") || "") || null,
      });
      formElement.reset();
      await load();
    } catch (exc) {
      setFormError(messageFrom(exc));
    }
  }

  async function onStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await addEquipmentStatus(selectedId, {
        operating_status: String(form.get("operating_status") || ""),
        effective_on: String(form.get("effective_on") || ""),
        source_reference: String(form.get("source_reference") || "") || null,
      });
      formElement.reset();
      const [rows, events] = await Promise.all([listEquipment(facilityId), listEquipmentStatus(selectedId)]);
      setEquipment(rows);
      setHistory(events);
    } catch (exc) {
      setFormError(messageFrom(exc));
    }
  }

  async function onMeter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const checked = meterSubmission({
        transmitter: String(form.get("transmitter_state") || "installed") as "installed" | "unknown",
        sourceKey: String(form.get("source_key") || ""),
        unit: unitUnknown ? "unknown" : String(form.get("unit") || ""),
      });
      await createMeter({
        facility_id: siteId,
        equipment_id: String(form.get("equipment_id") || "") || null,
        source_key: checked.source_key,
        name: String(form.get("name") || ""),
        medium: String(form.get("medium") || ""),
        measurement_type: String(form.get("measurement_type") || ""),
        unit: checked.unit,
        transmitter_state: checked.transmitter_state,
        source_reference: String(form.get("source_reference") || "") || null,
        calibration_note: String(form.get("calibration_note") || "") || null,
      });
      formElement.reset();
      setUnitUnknown(false);
      await load();
    } catch (exc) {
      setFormError(messageFrom(exc));
    }
  }

  async function onAbsent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      meterSubmission({ transmitter: "absent", sourceKey: "", unit: "" });
      await createStream({
        facility_id: siteId,
        equipment_id: String(form.get("equipment_id") || "") || null,
        stream_role: String(form.get("stream_role") || ""),
        transmitter_state: "absent",
        source_reference: String(form.get("source_reference") || "") || null,
      });
      formElement.reset();
      await load();
    } catch (exc) {
      setFormError(messageFrom(exc));
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading the operations register…</p>;
  if (denied) {
    return (
      <div className="max-w-lg space-y-3 rounded-xl border border-border bg-card p-6">
        <h2 className="text-xl font-semibold">Operations is not enabled</h2>
        <p className="text-sm text-muted-foreground">
          This organization can open the operations register only after it has been authorized. An industry choice or a
          questionnaire answer does not open it.
        </p>
        <Link className="text-sm font-medium text-primary" to="/workspace">
          Back to the workspace
        </Link>
      </div>
    );
  }
  if (error) {
    return (
      <div className="max-w-lg space-y-3 rounded-xl border border-border bg-card p-6">
        <h2 className="text-xl font-semibold">The register could not be loaded</h2>
        <p className="text-sm text-muted-foreground">{error}</p>
      </div>
    );
  }

  const selected = equipment.find((row) => row.id === selectedId);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Operations</p>
          <h2 className="mt-1 text-2xl font-semibold">
            {view === "equipment"
              ? "Equipment and meters"
              : view === "production"
                ? "Production and materials"
                : view === "utilities"
                  ? "Utilities and energy"
                  : "Import and review"}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {view === "equipment"
              ? "Register equipment, monitoring tags, and transmitter gaps. This view does not store fuel or emission results."
              : view === "production"
                ? "Register products, production, materials, and stock movements. Reported quantities stay as entered. This view does not calculate emissions."
                : view === "utilities"
                  ? "Register fuel, purchased electricity, on-site generation, meter readings, steam, and operating hours. Reported values stay as entered. This view does not calculate emissions."
                  : "Upload a workbook, check the column mapping, and review pending changes before they replace an accepted value. This view does not calculate emissions."}
          </p>
        </div>
        <label className="text-sm">
          <span className="mb-1 block text-muted-foreground">Site</span>
          <select
            aria-label="Site"
            className="rounded-md border border-input bg-background px-3 py-2"
            value={facilityId}
            onChange={(event) => {
              const next = event.target.value;
              setFacilityId(next);
              window.sessionStorage.setItem(
                tenantStorageKey(WORKSPACE_FACILITY_KEY),
                next === "all" ? "organization" : next,
              );
              load(next).catch((exc: unknown) => setError(messageFrom(exc)));
            }}
          >
            <option value="all">All sites</option>
            {facilities.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </label>
      </header>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`rounded-md px-3 py-2 text-sm ${view === "equipment" ? "bg-primary text-primary-foreground" : "border border-input"}`}
          onClick={() => setView("equipment")}
        >
          Equipment and meters
        </button>
        <button
          type="button"
          className={`rounded-md px-3 py-2 text-sm ${view === "production" ? "bg-primary text-primary-foreground" : "border border-input"}`}
          onClick={() => setView("production")}
        >
          Production and materials
        </button>
        <button
          type="button"
          className={`rounded-md px-3 py-2 text-sm ${view === "utilities" ? "bg-primary text-primary-foreground" : "border border-input"}`}
          onClick={() => setView("utilities")}
        >
          Utilities and energy
        </button>
        <button
          type="button"
          className={`rounded-md px-3 py-2 text-sm ${view === "import" ? "bg-primary text-primary-foreground" : "border border-input"}`}
          onClick={() => setView("import")}
        >
          Import and review
        </button>
      </div>
      {!canEdit && (
        <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          You can view this register. Editing is limited to an editor or administrator.
        </p>
      )}
      {formError && view === "equipment" && <p className="text-sm text-destructive">{formError}</p>}
      {view === "production" ? (
        <ProductionMaterials facilityId={facilityId} canEdit={canEdit} />
      ) : view === "utilities" ? (
        <UtilitiesEnergy facilityId={facilityId} canEdit={canEdit} equipment={equipment} meters={meters} />
      ) : view === "import" ? (
        <ImportReview facilityId={facilityId} canEdit={canEdit} />
      ) : (
      <>

      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-lg font-semibold">Equipment register</h3>
        {equipment.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No equipment is registered for this view.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border text-sm">
            {equipment.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <button type="button" className="text-left" onClick={() => setSelectedId(row.id)}>
                  <span className="font-medium">{row.name}</span>
                  <span className="text-muted-foreground">
                    {" "}
                    · {row.code} · {row.category} · {row.equipment_type} · {row.operating_status}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {canEdit && siteId && (
          <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={onEquipment}>
            <input name="code" required placeholder="Identifier" aria-label="Equipment identifier" className="rounded-md border border-input bg-background px-3 py-2" />
            <input name="name" required placeholder="Name" aria-label="Equipment name" className="rounded-md border border-input bg-background px-3 py-2" />
            <select name="category" aria-label="Equipment category" className="rounded-md border border-input bg-background px-3 py-2">
              {CATEGORIES.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <input name="equipment_type" required placeholder="Type" aria-label="Equipment type" className="rounded-md border border-input bg-background px-3 py-2" />
            <select name="operating_status" aria-label="Operating status" className="rounded-md border border-input bg-background px-3 py-2">
              {STATUSES.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
            <input name="effective_on" required type="date" aria-label="Status effective date" className="rounded-md border border-input bg-background px-3 py-2" />
            <input name="source_reference" placeholder="Source reference" aria-label="Equipment source reference" className="rounded-md border border-input bg-background px-3 py-2 md:col-span-2" />
            <button type="submit" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground md:col-span-2">
              Add equipment
            </button>
          </form>
        )}
        {canEdit && !siteId && (
          <p className="mt-3 text-sm text-muted-foreground">Choose a site before adding equipment.</p>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-lg font-semibold">Status history</h3>
        {!selected ? (
          <p className="mt-3 text-sm text-muted-foreground">Select an equipment item to see its status history.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted-foreground">{selected.name}</p>
            {history.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No status events are recorded.</p>
            ) : (
              <ul className="mt-3 space-y-1 text-sm">
                {history.map((row) => (
                  <li key={row.id}>
                    {row.effective_on} · {row.operating_status}
                    {row.source_reference ? ` · ${row.source_reference}` : ""}
                  </li>
                ))}
              </ul>
            )}
            {canEdit && (
              <form className="mt-4 grid gap-3 md:grid-cols-3" onSubmit={onStatus}>
                <select name="operating_status" aria-label="New operating status" className="rounded-md border border-input bg-background px-3 py-2">
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
                <input name="effective_on" required type="date" aria-label="New status effective date" className="rounded-md border border-input bg-background px-3 py-2" />
                <input name="source_reference" placeholder="Source reference" aria-label="Status source reference" className="rounded-md border border-input bg-background px-3 py-2" />
                <button type="submit" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground md:col-span-3">
                  Add status
                </button>
              </form>
            )}
          </>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-lg font-semibold">Meter and monitoring tag register</h3>
        {meters.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No meters are registered for this view.</p>
        ) : (
          <ul className="mt-3 space-y-1 text-sm">
            {meters.map((row) => {
              const owner = equipment.find((item) => item.id === row.equipment_id);
              return (
                <li key={row.id}>
                  {row.source_key} · {row.name} · {row.medium} · {row.measurement_type} · {row.unit} · {row.transmitter_state}
                  {owner ? ` · ${owner.name}` : " · Facility meter"}
                </li>
              );
            })}
          </ul>
        )}
        {streams.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
            {streams.map((row) => (
              <li key={row.id}>
                {row.stream_role} · transmitter {row.transmitter_state}
                {row.meter_id ? "" : " · no meter identifier"}
              </li>
            ))}
          </ul>
        )}
        {canEdit && siteId && (
          <>
            <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={onMeter}>
              <input name="source_key" required placeholder="Tag or meter identifier" aria-label="Meter identifier" className="rounded-md border border-input bg-background px-3 py-2" />
              <input name="name" required placeholder="Name" aria-label="Meter name" className="rounded-md border border-input bg-background px-3 py-2" />
              <select name="equipment_id" aria-label="Linked equipment" className="rounded-md border border-input bg-background px-3 py-2">
                <option value="">Facility meter, not tied to one equipment item</option>
                {equipment.filter((row) => row.facility_id === siteId).map((row) => (
                  <option key={row.id} value={row.id}>{row.name}</option>
                ))}
              </select>
              <select name="medium" aria-label="Measurement medium" className="rounded-md border border-input bg-background px-3 py-2">
                {["gas", "steam", "electricity", "liquid", "concentration", "level", "flow", "temperature", "power", "other"].map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
              <select name="measurement_type" aria-label="Measurement type" className="rounded-md border border-input bg-background px-3 py-2">
                {["interval_quantity", "cumulative_register", "concentration", "level", "flow", "temperature", "power", "status", "other"].map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
              <select name="transmitter_state" aria-label="Transmitter state" className="rounded-md border border-input bg-background px-3 py-2">
                <option value="installed">Installed</option>
                <option value="unknown">Unknown</option>
              </select>
              <input name="unit" placeholder="Unit" aria-label="Measurement unit" disabled={unitUnknown} className="rounded-md border border-input bg-background px-3 py-2" />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={unitUnknown} onChange={(event) => setUnitUnknown(event.target.checked)} />
                Unit is unknown
              </label>
              <input name="source_reference" placeholder="Source reference" aria-label="Meter source reference" className="rounded-md border border-input bg-background px-3 py-2" />
              <input name="calibration_note" placeholder="Calibration note" aria-label="Calibration note" className="rounded-md border border-input bg-background px-3 py-2" />
              <button type="submit" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground md:col-span-2">
                Add meter
              </button>
            </form>
            <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={onAbsent}>
              <p className="text-sm text-muted-foreground md:col-span-2">
                Record a missing transmitter without creating a meter identifier or a zero reading.
              </p>
              <input name="stream_role" required placeholder="Stream role" aria-label="Stream role" className="rounded-md border border-input bg-background px-3 py-2" />
              <select name="equipment_id" aria-label="Stream equipment" className="rounded-md border border-input bg-background px-3 py-2">
                <option value="">Facility stream</option>
                {equipment.filter((row) => row.facility_id === siteId).map((row) => (
                  <option key={row.id} value={row.id}>{row.name}</option>
                ))}
              </select>
              <input name="source_reference" placeholder="Source reference" aria-label="Stream source reference" className="rounded-md border border-input bg-background px-3 py-2 md:col-span-2" />
              <button type="submit" className="rounded-md border border-input px-3 py-2 text-sm font-medium md:col-span-2">
                Record absent transmitter
              </button>
            </form>
          </>
        )}
      </section>
      </>
      )}
    </div>
  );
}

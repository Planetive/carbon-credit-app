import { FormEvent, useEffect, useState } from "react";
import {
  MaterialRow,
  MovementRow,
  ProductRow,
  ProductionRow,
  ReconciliationRow,
  createMaterial,
  createMovement,
  createProduct,
  createProduction,
  listMaterials,
  listMovements,
  listProducts,
  listProduction,
  listReconciliation,
  selectProduction,
} from "./api";
import { monthPeriod, quantitySubmission } from "./rules";

const field = "rounded-md border border-input bg-background px-3 py-2";
const QUANTITY_STATES = ["reported", "explicit_zero", "missing", "unknown", "not_applicable"] as const;
const FEED_CLASSES = ["fresh", "recycled", "unknown", "not_applicable"] as const;
const MOVEMENTS = [
  "receipt",
  "consumption",
  "opening_stock",
  "closing_stock",
  "transfer_in",
  "transfer_out",
  "adjustment_increase",
  "adjustment_decrease",
] as const;
const QUALITIES = [
  "as_reported",
  "missing",
  "explicit_zero",
  "unknown",
  "no_operation_confirmed",
  "token_unresolved",
] as const;
const MATERIAL_CATEGORIES = [
  ["feedstock", "Feedstock"],
  ["chemical", "Chemical"],
  ["catalyst", "Catalyst"],
  ["packaging", "Packaging"],
  ["other", "Other"],
] as const;

function messageFrom(error: unknown): string {
  const raw = error instanceof Error ? error.message : "Production and materials could not be loaded.";
  try {
    const parsed = JSON.parse(raw) as { detail?: string };
    if (typeof parsed.detail === "string") return parsed.detail;
  } catch {
    // The response was already plain text.
  }
  return raw;
}

function quantityLabel(row: { quantity_state: string; quantity: string | null; unit: string | null }): string {
  if (row.quantity_state === "missing") return "missing";
  if (row.quantity_state === "unknown") return "unknown";
  if (row.quantity_state === "not_applicable") return "not applicable";
  if (row.quantity_state === "explicit_zero") return `0 ${row.unit || ""}`.trim();
  return `${row.quantity ?? ""} ${row.unit || ""}`.trim();
}

export default function ProductionMaterials({
  facilityId,
  canEdit,
}: {
  facilityId: string;
  canEdit: boolean;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [month, setMonth] = useState("");
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [materials, setMaterials] = useState<MaterialRow[]>([]);
  const [production, setProduction] = useState<ProductionRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [reconciliation, setReconciliation] = useState<ReconciliationRow[]>([]);
  const siteId = facilityId === "all" ? "" : facilityId;

  async function load(nextMonth = month, nextFacility = facilityId) {
    let period: { period_start: string; period_end: string } | undefined;
    if (nextMonth) period = monthPeriod(nextMonth);
    const [productRows, materialRows, productionRows, movementRows, checks] = await Promise.all([
      listProducts(),
      listMaterials(),
      listProduction(nextFacility, period),
      listMovements(nextFacility, period),
      listReconciliation(nextFacility, period),
    ]);
    setProducts(productRows);
    setMaterials(materialRows);
    setProduction(productionRows);
    setMovements(movementRows);
    setReconciliation(checks);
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
  }, [facilityId, month]);

  async function onProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await createProduct({
        code: String(form.get("code") || ""),
        name: String(form.get("name") || ""),
        production_unit: String(form.get("production_unit") || ""),
      });
      formElement.reset();
      await load();
    } catch (exc) {
      setFormError(messageFrom(exc));
    }
  }

  async function onProduction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const period = monthPeriod(month);
      const quantity = quantitySubmission({
        state: String(form.get("quantity_state") || ""),
        quantity: String(form.get("quantity") || ""),
        unit: String(form.get("unit") || ""),
      });
      await createProduction({
        facility_id: siteId,
        product_id: String(form.get("product_id") || ""),
        ...period,
        ...quantity,
        basis: String(form.get("basis") || "") || null,
        source_reference: String(form.get("source_reference") || "") || null,
        remark: String(form.get("remark") || "") || null,
        quality_status: String(form.get("quality_status") || "as_reported"),
        selected: form.get("selected") === "on",
      });
      formElement.reset();
      await load();
    } catch (exc) {
      setFormError(messageFrom(exc));
    }
  }

  async function onMaterial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await createMaterial({
        code: String(form.get("code") || ""),
        name: String(form.get("name") || ""),
        category: String(form.get("category") || ""),
        measurement_unit: String(form.get("measurement_unit") || ""),
      });
      formElement.reset();
      await load();
    } catch (exc) {
      setFormError(messageFrom(exc));
    }
  }

  async function onMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const period = monthPeriod(month);
      const quantity = quantitySubmission({
        state: String(form.get("quantity_state") || ""),
        quantity: String(form.get("quantity") || ""),
        unit: String(form.get("unit") || ""),
      });
      await createMovement({
        facility_id: siteId,
        material_id: String(form.get("material_id") || ""),
        ...period,
        movement_type: String(form.get("movement_type") || ""),
        feed_class: String(form.get("feed_class") || ""),
        quantity_origin: String(form.get("quantity_origin") || "reported"),
        inventory_boundary: String(form.get("inventory_boundary") || ""),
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

  if (loading) return <p className="text-sm text-muted-foreground">Loading production and materials…</p>;
  if (error) {
    return (
      <div className="max-w-lg space-y-3 rounded-xl border border-border bg-card p-6">
        <h3 className="text-xl font-semibold">Production and materials could not be loaded</h3>
        <p className="text-sm text-muted-foreground">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <label className="block max-w-xs text-sm">
        <span className="mb-1 block text-muted-foreground">Reporting month</span>
        <input
          type="month"
          aria-label="Reporting month"
          className={field}
          value={month}
          onChange={(event) => setMonth(event.target.value)}
        />
      </label>
      {formError && <p className="text-sm text-destructive">{formError}</p>}

      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-lg font-semibold">Product register</h3>
        {products.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No products are registered.</p>
        ) : (
          <ul className="mt-3 space-y-1 text-sm">
            {products.map((row) => (
              <li key={row.id}>
                {row.code} · {row.name} · {row.production_unit}
              </li>
            ))}
          </ul>
        )}
        {canEdit && (
          <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={onProduct}>
            <input name="code" required placeholder="Identifier" aria-label="Product identifier" className={field} />
            <input name="name" required placeholder="Name" aria-label="Product name" className={field} />
            <input name="production_unit" required placeholder="Production unit" aria-label="Production unit" className={field} />
            <button type="submit" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
              Add product
            </button>
          </form>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-lg font-semibold">Production records</h3>
        {production.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No production records are registered for this view.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {production.map((row) => {
              const product = products.find((item) => item.id === row.product_id);
              return (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {product ? product.name : "Product"} · {row.period_start} to {row.period_end} · {quantityLabel(row)} ·{" "}
                    {row.quality_status}
                    {row.selected ? " · selected" : ""}
                  </span>
                  {canEdit && !row.selected && (
                    <button
                      type="button"
                      className="rounded-md border border-input px-2 py-1 text-xs"
                      onClick={() => {
                        setFormError("");
                        selectProduction(row.id)
                          .then(() => load())
                          .catch((exc: unknown) => setFormError(messageFrom(exc)));
                      }}
                    >
                      Mark selected
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {canEdit && siteId && month && products.length > 0 && (
          <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={onProduction}>
            <select name="product_id" aria-label="Product" className={field}>
              {products.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
            <select name="quantity_state" aria-label="Production quantity state" className={field}>
              {QUANTITY_STATES.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
            <input name="quantity" placeholder="Quantity" aria-label="Production quantity" className={field} />
            <input name="unit" placeholder="Reported unit" aria-label="Production unit reported" className={field} />
            <select name="basis" aria-label="Production basis" className={field}>
              <option value="">Basis not stated</option>
              <option value="actual">actual</option>
              <option value="estimated">estimated</option>
              <option value="unknown">unknown</option>
            </select>
            <select name="quality_status" aria-label="Production data quality" className={field}>
              {QUALITIES.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
            <input name="source_reference" placeholder="Source reference" aria-label="Production source reference" className={field} />
            <input name="remark" placeholder="Remark" aria-label="Production remark" className={field} />
            <label className="flex items-center gap-2 text-sm">
              <input name="selected" type="checkbox" />
              Selected record for this product and month
            </label>
            <button type="submit" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
              Add production record
            </button>
          </form>
        )}
        {canEdit && (!siteId || !month) && (
          <p className="mt-3 text-sm text-muted-foreground">Choose a site and a reporting month before adding production.</p>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-lg font-semibold">Material register</h3>
        {materials.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No materials are registered.</p>
        ) : (
          <ul className="mt-3 space-y-1 text-sm">
            {materials.map((row) => (
              <li key={row.id}>
                {row.code} · {row.name} · {row.category} · {row.measurement_unit}
              </li>
            ))}
          </ul>
        )}
        {canEdit && (
          <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={onMaterial}>
            <input name="code" required placeholder="Identifier" aria-label="Material identifier" className={field} />
            <input name="name" required placeholder="Name" aria-label="Material name" className={field} />
            <select name="category" aria-label="Material category" className={field}>
              {MATERIAL_CATEGORIES.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <input name="measurement_unit" required placeholder="Measurement unit" aria-label="Material measurement unit" className={field} />
            <button type="submit" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
              Add material
            </button>
          </form>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-lg font-semibold">Material movements and stock</h3>
        {movements.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No material movements are registered for this view.</p>
        ) : (
          <ul className="mt-3 space-y-1 text-sm">
            {movements.map((row) => {
              const material = materials.find((item) => item.id === row.material_id);
              return (
                <li key={row.id}>
                  {material ? material.name : "Material"} · {row.movement_type} · {row.feed_class} · {quantityLabel(row)} ·{" "}
                  {row.quantity_origin} · {row.inventory_boundary} · {row.quality_status}
                </li>
              );
            })}
          </ul>
        )}
        {canEdit && siteId && month && materials.length > 0 && (
          <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={onMovement}>
            <select name="material_id" aria-label="Material" className={field}>
              {materials.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
            <select name="movement_type" aria-label="Movement type" className={field}>
              {MOVEMENTS.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
            <select name="feed_class" aria-label="Material class" className={field}>
              {FEED_CLASSES.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
            <select name="quantity_origin" aria-label="Quantity origin" className={field}>
              <option value="reported">reported</option>
              <option value="inferred">inferred</option>
            </select>
            <select name="quantity_state" aria-label="Movement quantity state" className={field}>
              {QUANTITY_STATES.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
            <input name="quantity" placeholder="Quantity" aria-label="Movement quantity" className={field} />
            <input name="unit" placeholder="Reported unit" aria-label="Movement unit" className={field} />
            <input name="inventory_boundary" required placeholder="Inventory boundary" aria-label="Inventory boundary" className={field} />
            <select name="quality_status" aria-label="Movement data quality" className={field}>
              {QUALITIES.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
            <input name="source_reference" placeholder="Source reference" aria-label="Movement source reference" className={field} />
            <input name="remark" placeholder="Remark" aria-label="Movement remark" className={`${field} md:col-span-2`} />
            <button type="submit" className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground md:col-span-2">
              Add material movement
            </button>
          </form>
        )}
        {canEdit && (!siteId || !month) && (
          <p className="mt-3 text-sm text-muted-foreground">Choose a site and a reporting month before adding a movement.</p>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-lg font-semibold">Stock reconciliation</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Opening stock plus receipts, minus consumption, is compared with closing stock. Transfers and adjustments are included.
          A difference is flagged. Reported quantities stay as entered. This check does not calculate emissions.
        </p>
        {reconciliation.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No stock groups are available for this view.</p>
        ) : (
          <ul className="mt-3 space-y-3 text-sm">
            {reconciliation.map((row) => {
              const material = materials.find((item) => item.id === row.material_id);
              return (
                <li key={`${row.facility_id}-${row.material_id}-${row.period_start}-${row.inventory_boundary}-${row.unit}`}>
                  <p className="font-medium">
                    {material ? material.name : "Material"} · {row.inventory_boundary || "no boundary"} · {row.status}
                  </p>
                  <p className="text-muted-foreground">
                    Opening {row.opening ?? "—"} · receipts {row.receipts ?? "—"} · reported consumption{" "}
                    {row.reported_consumption ?? "—"} · inferred consumption {row.inferred_consumption ?? "—"} · closing{" "}
                    {row.closing ?? "—"}
                    {row.expected_closing ? ` · expected closing ${row.expected_closing}` : ""}
                    {row.consumption_basis ? ` · consumption basis ${row.consumption_basis}` : ""}
                    {row.unit ? ` · ${row.unit}` : ""}
                  </p>
                  {row.note && <p>{row.note}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

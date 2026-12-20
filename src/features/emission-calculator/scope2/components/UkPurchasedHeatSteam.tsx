import { useEffect, useState } from "react";
import { ChevronRight, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { getOrCreateDraftAssessment } from "@/api/ghg";
import { getCounterpartyApi } from "@/api/portfolio";
import {
  calcUkScope2HeatSteam,
  createUkScope2HeatSteamRecord,
  updateUkScope2HeatSteamRecord,
  type Scope2HeatSteamCalculation,
} from "@/api/calc";
import { ApiError } from "@/api/client";
import {
  readSelectedReportingYear,
  reportingYearChoices,
  writeSelectedReportingYear,
} from "@/features/emission-calculator/results/reportingYear";
import { useReportingYearSync } from "@/components/enterprise/ReportingPeriodControl";
import {
  readyCalculation,
  usePublishCalculationDetails,
} from "@/features/emission-calculator/workspace/calculationDetails";
import { UkHeatSteamCountrySelect } from "./UkHeatSteamCountrySelect";
import {
  heatSteamLocationLabel,
  missingHeatSteamCountryMessage,
  resolveHeatSteamLocation,
  type HeatSteamLocationHints,
  type ResolvedHeatSteamLocation,
} from "../ukHeatSteamLocation";

const MONTHS = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"];

function messageOf(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return "Purchased heat or steam could not be calculated.";
}

export function UkPurchasedHeatSteam({
  counterpartyId,
  locationHints,
  onTotalChange,
  onSaveAndNext,
}: {
  counterpartyId?: string;
  locationHints?: HeatSteamLocationHints;
  onTotalChange?: (totalKg: number) => void;
  onSaveAndNext?: () => void;
}) {
  const { toast } = useToast();
  const [year, setYear] = useState(readSelectedReportingYear);
  const [month, setMonth] = useState("01");
  const [resolvedLocation, setResolvedLocation] = useState<ResolvedHeatSteamLocation>({
    status: "unavailable",
  });
  const [selectedCountry, setSelectedCountry] = useState("");
  const [energyForm, setEnergyForm] = useState("purchased_heat");
  const [supplierName, setSupplierName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<"kWh" | "MWh">("kWh");
  const [result, setResult] = useState<Scope2HeatSteamCalculation | null>(null);
  const [activityId, setActivityId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const period = `${year}-${month}`;
  useReportingYearSync(setYear);
  usePublishCalculationDetails(
    result?.factor && result.total_t_co2e
      ? readyCalculation(
          [
            result.factor.value
              ? { label: "Emission factor", value: `${result.factor.value} ${result.factor.unit || ""}`.trim() }
              : null,
            {
              label: "Emission Factor Source",
              value: [result.factor.publisher, result.factor.source_document].filter(Boolean).join(" · "),
            },
            result.factor.unit ? { label: "Factor units", value: result.factor.unit } : null,
            quantity ? { label: "Activity quantity", value: `${quantity} ${unit}` } : null,
            result.factor.gwp_version ? { label: "GWP basis", value: result.factor.gwp_version } : null,
            { label: "Calculated emissions", value: `${result.total_t_co2e} tCO₂e` },
          ],
          result.methodology || null
        )
      : null
  );
  const country =
    resolvedLocation.status === "resolved" ? resolvedLocation.country : selectedCountry.trim();

  useEffect(() => {
    let cancelled = false;
    const applyHints = (hints: HeatSteamLocationHints) => {
      if (cancelled) return;
      setResolvedLocation(resolveHeatSteamLocation(hints));
    };

    applyHints(locationHints || {});
    if (!counterpartyId) return () => {
      cancelled = true;
    };

    void getCounterpartyApi(counterpartyId)
      .then((row) => {
        applyHints({
          ...locationHints,
          counterpartyGeography: row.geography ?? locationHints?.counterpartyGeography,
        });
      })
      .catch(() => applyHints(locationHints || {}));

    return () => {
      cancelled = true;
    };
  }, [counterpartyId, locationHints?.counterpartyGeography, locationHints?.facilityCountry, locationHints?.organizationCountry]);

  const calculate = async () => {
    setError(null);
    setResult(null);
    if (!country) {
      setError(missingHeatSteamCountryMessage());
      return;
    }
    setBusy(true);
    try {
      const calculated = await calcUkScope2HeatSteam({
        country,
        energy_form: energyForm,
        quantity,
        unit,
        period,
        supplier_name: supplierName.trim(),
      });
      if (!calculated.ok || calculated.save_allowed === false) {
        setError(calculated.error || "No verified purchased heat or steam factor is stored for this country.");
        return;
      }
      setResult(calculated);
      const kg = Number(calculated.total_kg_co2e);
      if (Number.isFinite(kg)) onTotalChange?.(kg);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!result?.save_allowed || !country) return;
    setBusy(true);
    setError(null);
    try {
      const assessment = await getOrCreateDraftAssessment("uk", period);
      const body = {
        country,
        energy_form: energyForm,
        quantity,
        unit,
        period,
        supplier_name: supplierName.trim(),
        assessment_id: assessment.id,
        counterparty_id: counterpartyId ?? null,
      };
      const saved = activityId
        ? await updateUkScope2HeatSteamRecord(activityId, body)
        : await createUkScope2HeatSteamRecord(body);
      setActivityId(saved.activity_id);
      setResult(saved.calculation);
      toast({ title: "Purchased heat and steam saved", description: `${saved.emissions_tco2e} tCO2e` });
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h4 className="text-lg font-semibold text-gray-900">Purchased heat and steam</h4>
        <p className="text-sm text-gray-600">
          The factor is a complete kg CO2e value for purchased heat or steam. It is not split into separate gases.
          On-site fuel combustion stays in Scope 1. The DESNZ UK district heat factor is used only when this
          activity is in the United Kingdom.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Reporting year</Label>
          <Select
            value={String(year)}
            onValueChange={(value) => {
              const next = Number(value);
              setYear(next);
              writeSelectedReportingYear(next);
            }}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {reportingYearChoices(year).map((choice) => (
                <SelectItem key={choice} value={String(choice)}>{choice}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Month</Label>
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {MONTHS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Purchased energy</Label>
          <Select value={energyForm} onValueChange={setEnergyForm}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="purchased_heat">Purchased heat</SelectItem>
              <SelectItem value="purchased_steam">Purchased steam</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>District energy location</Label>
          {resolvedLocation.status === "resolved" ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
              <p className="text-sm font-medium text-slate-900">{resolvedLocation.country}</p>
              <p className="text-xs text-slate-500">{heatSteamLocationLabel(resolvedLocation.source)}</p>
            </div>
          ) : (
            <UkHeatSteamCountrySelect value={selectedCountry} onChange={setSelectedCountry} />
          )}
        </div>
        <div>
          <Label>Supplier name</Label>
          <Input value={supplierName} onChange={(event) => setSupplierName(event.target.value)} />
        </div>
        <div>
          <Label>Quantity</Label>
          <Input value={quantity} onChange={(event) => setQuantity(event.target.value)} inputMode="decimal" />
        </div>
        <div>
          <Label>Unit</Label>
          <Select value={unit} onValueChange={(value) => setUnit(value as "kWh" | "MWh")}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="kWh">kWh</SelectItem>
              <SelectItem value="MWh">MWh</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      {result?.total_t_co2e && (
        <p className="text-sm text-gray-700">
          {result.total_kg_co2e} kg CO2e ({result.total_t_co2e} tCO2e). The factor was applied as a complete CO2e value
          {result.factor?.publisher
            ? `. ${result.factor.publisher}${result.factor.source_document ? `, ${result.factor.source_document}` : ""}`
            : ""}
          {result.factor?.country ? ` · ${result.factor.country}` : ""}.
        </p>
      )}
      <div className="flex gap-2">
        <Button type="button" onClick={calculate} disabled={busy} className="bg-[#1D9E75] hover:bg-[#22B87E] text-white">
          Calculate
        </Button>
        <Button type="button" onClick={save} disabled={busy || !result?.save_allowed} variant="outline">
          <Save className="mr-2 h-4 w-4" /> Save
        </Button>
        {onSaveAndNext && (
          <Button type="button" variant="outline" onClick={onSaveAndNext}>
            Next <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

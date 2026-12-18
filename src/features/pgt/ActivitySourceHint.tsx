/** Reusable printed-source hint for local-pilot screening (PGT.9A). */

const HINTS: Record<
  string,
  { pages: string; green: string; evidence: string; note?: string }
> = {
  E1: {
    pages: "68–69",
    green: "Solar PV / CSP generation and cogeneration are directly eligible (incl. hybrid solar–wind and floating PV).",
    evidence: "Technology description, plant type, and confirmation the facility is not dedicated to fossil operations.",
  },
  E2: {
    pages: "69–70",
    green: "Wind power generation criteria on the printed Energy card.",
    evidence: "Technology match to wind generation; exclusion checks as printed.",
  },
  E4: {
    pages: "72",
    green: "Geothermal lifecycle intensity threshold on the printed card (numeric measurement context required).",
    evidence: "Verified lifecycle gCO2e/kWh with reporting period and boundary confirmed.",
  },
  E10: {
    pages: "77",
    green: "Energy storage linked to Taxonomy-eligible activities is directly eligible.",
    evidence: "Record qualifying parent activity code (e.g. E1) and evidence that storage serves that eligible activity.",
    note: "Parent linkage is mandatory for eligibility — qualitative storage yes alone is insufficient.",
  },
  E11: {
    pages: "77–78",
    green: "Lifecycle GHG emissions ≤ 3 tCO2e per tonne of hydrogen (mandatory). Fossil-fuel hydrogen is excluded.",
    evidence: "Verified lifecycle intensity with unit tCO2e/t hydrogen, boundary, period, and evidence IDs.",
    note: "Generic reviewer confirmation cannot bypass the numeric threshold.",
  },
  E12: {
    pages: "78",
    green: "Production of heating or cooling from waste heat is eligible.",
    evidence: "Waste-heat source; DNSH pumps/equipment top-class energy label where relevant (or N/A justification).",
  },
  T2: {
    pages: "59–60",
    green: "Zero-emission micromobility fleets or systems are directly eligible.",
    evidence: "Fleet/system description confirming direct zero exhaust emissions.",
  },
  T8: {
    pages: "66",
    green: "Passenger cars and light commercial vehicles — apply Green or Amber criteria as printed.",
    evidence: "Vehicle class, emissions standard / zero-emission status per printed pathway.",
  },
  M7: {
    pages: "48",
    green: "Manufacture of renewable energy technologies per printed Manufacturing card.",
    evidence: "Product scope (RE tech), production description, and activity-specific DNSH responses.",
  },
  W2: {
    pages: "89–90",
    green: "Biowaste composting — Green/Amber/Red as printed on Water and waste card.",
    evidence: "Feedstock is separately collected biowaste; process and exclusion checks as printed.",
  },
  B2: {
    pages: "83–84",
    green: "Renovation meeting B1 savings OR +10% via on-site RE; certification pathway ≥20% vs ASHRAE/ECBC.",
    evidence: "Energy model / certificate verifying savings; fossil-use exclusions as printed.",
  },
  B3: {
    pages: "84–87",
    green: "Listed individual measures / professional services (conditioned or always eligible) as printed.",
    evidence: "Identify which listed measure(s) are financed; technical study where conditioned.",
  },
  E8: {
    pages: "74–76",
    green: "T&D on a decarbonisation path, microgrids, or listed RE-enabling modernisation (OR pathways).",
    evidence: "System pathway evidence or listed equipment purpose; fossil-connection exclusions.",
  },
  W3: {
    pages: "90–92",
    green: "Green blocked pending incomplete PEPA sentence in PDF; Amber until 2030 (pre-sort, monitoring, flaring transition &lt;3 years, digestate any-of).",
    evidence: "Amber pathway evidence; do not force Green until issuer clarifies the truncated PEPA clause.",
    note: "Incomplete printed Green environmental-compliance sentence is preserved and blocks Green outcomes.",
  },
  W4: {
    pages: "92–93",
    green: "Closed landfill LFG capture with energy use/biomethane and leak monitoring (all criteria).",
    evidence: "Closure status; gas use and leak monitoring. Amber flaring branch restricted (overlap with Red unresolved).",
    note: "Amber flaring-only pathway blocked pending Amber↔Red flaring interpretation.",
  },
  B1: {
    pages: "80–82",
    green: "New buildings — Option 1 (≥20% vs ASHRAE 90.1/ECBC), Option 2 (&lt;23 kg CO₂e/m²·year until 2030), or Option 3 certification ≥20%.",
    evidence: "Energy model / operational intensity / third-party certification vs printed baselines.",
  },
  E5: {
    pages: "72–73",
    green: "Bioenergy lifecycle intensity &lt;100 gCO₂e/kWh AND sustainable feedstock (waste / agriculture Taxonomy / listed certifications).",
    evidence: "Verified lifecycle intensity plus feedstock sustainability evidence.",
    note: "Lifecycle numeric threshold cannot be bypassed by qualitative confirmation alone.",
  },
  T1: {
    pages: "58–59",
    green: "Zero direct-emission public transport fleets OR sustainable biofuels/biomethane pathways.",
    evidence: "Fleet technology; Amber pkm / hybrid efficiency until end-2030 where applicable.",
  },
  M6: {
    pages: "47",
    green: "Manufacture/repurpose of rechargeable batteries/packs OR recycling of end-of-life batteries.",
    evidence: "Product/process scope; circular-economy and pollution DNSH as printed.",
  },
  M8: {
    pages: "49",
    green: "Manufacture of listed low-carbon transport technologies (EV/hybrid, ZDE fleets, watercraft, etc.).",
    evidence: "Product scope matching printed list; circular design and refrigerant DNSH as printed.",
  },
};

export function ActivitySourceHint({ activityCode }: { activityCode: string | null }) {
  const code = (activityCode || "").toUpperCase();
  const hint = HINTS[code];
  if (!hint) return null;
  return (
    <aside className="rounded-lg border border-[#D5E4DE] bg-[#F7FCFA] px-3 py-3 text-[12px] leading-5 text-[#334155]">
      <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#0F6E56]">
        Printed source · pp. {hint.pages}
      </p>
      <p className="mt-1">
        <span className="font-semibold text-[#10221C]">Green pathway: </span>
        {hint.green}
      </p>
      <p className="mt-1">
        <span className="font-semibold text-[#10221C]">Evidence for bank review: </span>
        {hint.evidence}
      </p>
      {hint.note ? <p className="mt-1 text-[#64748B]">{hint.note}</p> : null}
      <p className="mt-2 text-[11px] text-[#64748B]">Local Pilot — Not Reportable. Answers are not automatic taxonomy alignment.</p>
    </aside>
  );
}

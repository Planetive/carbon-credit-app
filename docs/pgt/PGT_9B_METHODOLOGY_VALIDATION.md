# PGT.9B — Methodology validation

**Official PDF:** `C:\Users\Fahad\Desktop\planetive resources\PGT 2025.pdf` (Pakistan Green Taxonomy | 2025 Edition).  
**Freeze:** `pgt-methodology-2025.2a` + `pgt-decision-rules-2025.2a-candidate.3`.  
**Principle:** Cross-check packages against the PDF; do not invent missing text. Record incomplete in-source sentences as unresolved.

## 9A PDF cross-check (gaps closed)

| Code | PDF pp. | Verified | 9B enforcement |
|------|---------|----------|----------------|
| E10 | 77 | Storage from Taxonomy-eligible activities directly eligible | Eligibility requires qualifying parent activity code + linkage evidence |
| E11 | 78 | Lifecycle GHG **≤ 3 tCO₂e/t H₂**; fossil H₂ red | Local mandatory numeric contract; qualitative alone cannot pass |
| E12 | 78 | Waste-heat H&C eligible; DNSH energy label **where relevant** | Conditional N/A with justification supported |
| T8 | 66 | Zero tailpipe green; PHEV amber **until 2030** | `pathway_windows.amber.valid_until=2030-12-31` |
| M7 | 48 | Listed RE tech / appliances manufacture | Green branch `logic=any` for listed alternatives |
| W2 | 89–90 | Green all / Amber all / Red any | Engine paths verified green, amber, exclusion |
| Fragments | — | Candidate scoring flags restored after join | Same aligner as 9A; absorbed children re-scorable |

## Phase 9B activities

### B2 — Renovation of existing buildings (pp. 83–84)

| Topic | PDF / package |
|-------|----------------|
| Green | OR: meet B1 savings **or** +10% via on-site RE; certification ≥20% vs ASHRAE 90.1 / ECBC Pakistan 2023 |
| Amber | N.A. |
| Red | Fossil extraction/storage/manufacture use; direct fossil ops energy |
| DNSH | Water ≥20% or reuse; circular ≥20% waste/materials; asbestos inspection |
| Logic | Package green `logic=any` |
| Unresolved | Provisional numeric DNSH/water rows not in frozen pilot allowlist → reviewed qualitative only |

### B3 — Individual measures and professional services (pp. 84–87)

| Topic | PDF / package |
|-------|----------------|
| Green | Conditioned vs always-eligible listed measures; municipal lists |
| Amber / Red / DNSH | N.A. |
| Logic | Green `logic=any` (one listed measure sufficient) |
| Unresolved | Large catalogue UX; conditioned measures need technical study evidence (reviewer) |

### E8 — Transmission and distribution of electricity (pp. 74–76)

| Topic | PDF / package |
|-------|----------------|
| Green | OR: decarbonisation path (67% / 100 gCO₂e/kWh), microgrids, listed modernisation |
| Amber | IGCEP 209 g by FY2034; NEP 60% RE by 2030 |
| Red | Fossil plant connection; >100 gCO₂e/kWh direct connect |
| Logic | Green `logic=any` |
| Unresolved | PDF Option 1(b) average-factor text incomplete in extract — not filled in software |

### W3 — Biowaste AD (pp. 90–92)

| Topic | PDF / package |
|-------|----------------|
| Green | ALL: source-sep, monitoring, biogas use, digestate compliance |
| Amber | Until 2030; pre-sorted; flaring transition &lt;3 years |
| Red | Any of: no segregation/pre-sort; no leak detection; digestate unused |
| Unresolved | One green PEPA sentence truncated mid-phrase in PDF text |

### W4 — Landfill gas capture and use (pp. 92–93)

| Topic | PDF / package |
|-------|----------------|
| Green | ALL: closed cell; gas use/biomethane; leak monitoring |
| Amber | Until 2030 flaring-only if transition &lt;3 years |
| Red | Operational MSW cells; no capture / flare without use |

## Restricted

M2 / W5 remain incomplete — no positive classification.

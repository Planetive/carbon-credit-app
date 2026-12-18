# PGT.1A — Assessment Pathways

**Date:** 2026-12-14  
**Status:** Documentation only. Pathways are described from the edition’s figures. They are not implemented.  
**Sources:** PGT-SRC-01 pages 23–38, 39–153, and Annex 3 (page 162); PGT-SRC-02 pages 8–10.  
**Companion notes:** [Methodology foundation](PGT_METHODOLOGY_FOUNDATION.md), [discrepancy register](PGT_METHODOLOGY_DISCREPANCY_REGISTER.md).

The 2025 edition uses four assessment pathways. Climate change mitigation, climate change adaptation, land use, and tourism do not share one decision tree. A future module should select the pathway from the activity’s place in the edition, then apply only that figure.

All four pathways still sit on the Annex 3 frame (page 162): listed eligibility, then substantial contribution, then DNSH, then minimum social safeguards. The content of the substantial-contribution step is what changes.

## 1. Selecting the pathway

| If the activity is listed under | Use | Do not use |
|---|---|---|
| Mitigation sectors, pages 39–103 | Figure 1 | The adaptation “automatically eligible” test, unless the mitigation card itself says the measure is directly eligible |
| Adaptation sectors, pages 104–129 | Figure 2 and Box 2 | The mitigation Green / Amber / Red labels, unless a specific card points back to a mitigation threshold |
| Agriculture, livestock, forestry, fishing, aquaculture, pages 130–149 | Figure 3 | A single facility-level tCO2e threshold as the whole test |
| Tourism, pages 150–153 | Figure 4 and Table 6 | A land-use basic / intermediate / advanced label |

An activity can appear in more than one objective. The edition’s example is desalination, which it says affects both mitigation and adaptation (page 19). The assessment follows the card the user is applying. Co-benefits in Annex 1 (page 158) do not merge the pathways into one score.

## 2. Climate change mitigation — Figure 1

Source: PGT-SRC-01, pages 23 and 36. Figure title: “Taxonomy Application for Sectors and Activities That Contribute Substantially to Climate Change Mitigation Objective”.

```text
Activity in a mitigation sector
        |
        v
Is the sector and activity listed?          (Annex 3, Step 1)
        | no
        +----> not listed (not Taxonomy-eligible under Annex 3)
        | yes
        v
Substantial contribution — traffic light
        |
        +-- Green: near-zero or 1.5°C-aligned pathway
        +-- Amber: not on that pathway now; transition or short-term reduction
        |         sunset: NDC 2030, with the exceptions in footnote 4
        +-- Red: "Not eligible under the taxonomy"
        |
        v
Generic DNSH (Table 1) and specific DNSH on the activity card
        |
        v
Minimum social safeguards (Table 2), entity level
        |
        v
Aligned only if substantial contribution, DNSH, and MSS are all demonstrated
        (page 36 and Annex 3)
```

Enumerated mitigation activities in the edition, matching the FAQ count of 55:

| Sector | Cards | Count |
|---|---|---|
| Manufacturing | M1–M15 | 15 |
| Transport | T1–T9 | 9 |
| Energy | E1–E14 | 14 |
| Construction | B1–B4 | 4 |
| Water and waste | W1–W11 | 11 |
| ICT | ICT1–ICT2 | 2 |

Branches that matter:

- **Green and Amber are different classes.** Amber is still a substantial-contribution result. Figure 1 sends both toward DNSH and MSS. The figure does not say Amber fails alignment by itself.
- **Red is worded as not eligible.** Annex 3 uses “eligible” for being listed. Keep both facts. See discrepancy PGT-DISC-04.
- **Direct eligibility inside a Green card** (for example secondary aluminium, or scrap-based electric-arc steel) is a Green criterion on that card, not a reason to switch the activity onto the adaptation pathway.
- **Sunset dates** stay on the Amber branch. Conflicting years are not normalised in this flow. See PGT-DISC-02.
- **Emission boundary** is the card, or the FAQ default of Scope 1 and Scope 2. Lifecycle is a branch only where the card requires it.

Outcome set for this pathway: not listed; listed and Green, subject to DNSH and MSS; listed and Amber, subject to DNSH, MSS, and the card’s sunset; listed and Red as printed; aligned; not aligned because a required demonstration is missing or failed. “Aligned” is the edition’s word for passing the full screening set. It is not a credit decision.

## 3. Climate change adaptation — Figure 2

Source: PGT-SRC-01, pages 23, 37, and 104–129. Figure title: “Taxonomy Application for Sectors and Activities That Contribute Substantially to Climate Change Adaptation Objective”.

```text
Activity in an adaptation sector
        |
        v
Listed in the adaptation cards?             (Annex 3, Step 1)
        | no --> not listed
        | yes
        v
Substantial contribution — one of four modes
        |
        +-- Mode 1. Quantifiable or verifiable metric or threshold
        +-- Mode 2. Climate risk reduction or resilience, via assessment (Box 2)
        +-- Mode 3. Automatically eligible (maladaptation risk known to be low)
        +-- Mode 4. Generic technical criteria for adapted or enabling activities
        |
        v
Generic DNSH and specific DNSH
        |
        v
Minimum social safeguards
        |
        v
Alignment only when the selected mode and the harm and social tests are demonstrated
```

Box 2 splits Mode 2 by risk (page 104):

- High risk: quantitative and qualitative technical analysis may be used.
- Low to moderate risk: qualitative analysis should be used.
- The assessment considers material hazards and an adaptation plan over the lifetime of the project, as repeated on the individual cards.

Figure 2’s extracted text says generic DNSH is in “Table 5”. The document’s Table 5 is not the generic DNSH table. Use Table 1 as the generic DNSH table, and leave the figure’s citation unresolved (PGT-DISC-05).

### Adaptation inventory

The coded cards sum to 76, which matches the FAQ sector counts and not the prose count of 77 (PGT-DISC-01).

| Sector | Codes | FAQ count | Cards found |
|---|---|---|---|
| Water | WA1–WA21 | 21 | 21 |
| Transport | TA1–TA5 | 5 | 5 |
| ICT | ICTA1–ICTA9 | 9 | 9 |
| Construction | CA1–CA12 | 12 | 12 |
| Disaster risk management | DRA1–DRA11 | 11 | 11 |
| Manufacturing | MA1–MA7 | 7 | 7 |
| Energy | EA1–EA6 | 6 | 6 |
| Waste | WSA1–WSA5 | 5 | 5 |

Mode 3 examples printed as “Automatically eligible” include WA7 rainwater harvesting, WA16 monitoring and meteorological systems, WA17 early warning systems, WA21 capacity enhancement, TA3 vulnerability research, TA4 updating standards, ICTA3 disaster warning systems, ICTA4 intelligent data collection, ICTA6 climate research, and DRA1 emergency services. Automatic eligibility is a printed mode. It is not inferred for a card that instead requires a risk assessment.

Several adaptation cards also carry their own DNSH lines (water activities, ICTA1). Those are specific DNSH, in addition to the generic table.

Some adaptation cards point at another pathway instead of inventing a second threshold. TA5 requires low-carbon energy and vehicle fleets that meet the mitigation transport thresholds. That is a cross-reference, not a merger of Figure 1 and Figure 2.

## 4. Agriculture, livestock, forestry, fishing and aquaculture — Figure 3

Source: PGT-SRC-01, pages 23, 37, and 130–149. Figure title: “Taxonomy Application for Activities in the Agriculture (Including Livestock), Forestry, Fishing and Aquaculture Contributing to Multiple Environmental Objectives”.

```text
Land-use activity
        |
        v
Listed activity group?
        A1 perennial and non-perennial crops          ISIC/PSIC A011, A012
        A2 animal production                          ISIC/PSIC A014
        F1 sustainable forest management              A0200, A0210
        F2 forestry plantation                        A0200, A0210
        F3 conservation, restoration, pristine forest A0200, A0210
        FA1 sustainable aquaculture                   A031
        FA2 sustainable fishing                       A032
        | no --> not listed
        | yes
        v
Practice-based substantial contribution
        |
        +-- Green practices
        |     basic, intermediate, or advanced
        |     by complexity
        |     "directly contribute to improve different environmental objectives"
        +-- Amber practices
        |     transitional practices toward more sustainable production
        +-- Red practices
              "Not eligible under the taxonomy"
        |
        v
Generic DNSH and specific DNSH
        |
        v
Social safeguards
        (Figure 3 text says "Table 6"; Table 6 is the tourism guide.
         MSS criteria are Table 2. See PGT-DISC-05.)
```

The edition states that this sector uses 101 practices and that the traffic light classifies substantial contribution as Green, Amber, and Red (pages 15 and 20). The FAQ counts 2 agriculture and livestock activities, 3 forestry activities, and 2 fishing and aquaculture activities (pages 8–9). Those seven codes are the activity groups above. The 101 figure is a practice count inside the groups. This phase did not re-count every practice line, so 101 remains the edition’s stated total and is not confirmed practice by practice.

Environmental objectives named on the crop card are the full set: mitigation, adaptation and resilience, water, ecosystems and biodiversity, pollution prevention, circular economy, and sustainable land management (page 132). That is why this pathway is not a mitigation-only test.

Land-use DNSH for sustainable land management is deferred by Table 1 to Annex 6 and Annex 7 (page 25). Fishing and aquaculture cards also point at Table 5, which really is the national plans table on page 146. That correct use of Table 5 should not be confused with Figure 3’s incorrect generic-DNSH citation.

Practice lists on the cards are marked non-exhaustive in the crop section (page 132). A practice that is not printed cannot be added by analogy.

## 5. Tourism — Figure 4

Source: PGT-SRC-01, pages 38 and 150–153, Box 3 and Table 6. Figure title: “Taxonomy Application for Tourism Sector”.

```text
Tourism investment
        |
        v
Before development: deforestation and habitat destruction must be
ruled out (Box 3). Figure 4 also says demonstrate alignment with
national strategies. Box 3 says investments should be aligned with
strategies such as the four it names (PGT-DISC-20). Do not treat
the four names as a closed mandatory list, and do not drop the figure
        |
        v
Select one sustainable practice and demonstrate its criteria (Table 6)
        TO1 Protected Area Initiative
        TO2 Tourism infrastructure, including buildings
        TO3 Utility services: energy, water, and waste
        TO4 Passenger transport
        TO5 Climate ICT infrastructure for tourists
        TO6 Retrofit of coastal tourism properties
        TO7 Responsible adventure tourism — sustainable trekking
        |
        v
Generic DNSH
        |
        v
Minimum social safeguards
```

Figure 4, as extracted, does not draw a Green / Amber / Red split and does not draw a separate specific-DNSH box. Table 6 then sends several investments into other activity cards, and those cards have their own tests:

| Practice | Where the criteria actually sit |
|---|---|
| TO1 | Forestry activity F3 |
| TO2 | Construction B1–B4, including their DNSH by reference; timber via F1 and F2 only. F3 is TO1 |
| TO3 | Waste-sector criteria; energy renewable sources or the 100 gCO2/kWh energy threshold; water mitigation or adaptation activities |
| TO4 | Transport-sector criteria |
| TO5 | Printed as directly eligible for forecast infrastructure |
| TO6 | Printed as directly eligible for coastal retrofit in identified vulnerable areas |
| TO7 | A non-exhaustive list of visitor-management measures, plus a pointer to Global Sustainable Tourism Council criteria |

“Directly eligible” on TO5 and TO6 is the card’s substantial-contribution statement. Figure 4 still shows generic DNSH and social safeguards after the practice is selected. Direct eligibility was not read as a waiver of those two steps, because the figure still contains them.

The FAQ counts 7 tourism activities (page 8). Table 6 has TO1–TO7. Those counts match.

## 6. Shared outcome vocabulary

Use the edition’s words. Do not replace them with a score.

| Outcome | When the edition supports it |
|---|---|
| Not listed | Sector or activity is not in the taxonomy (Annex 3, Step 1) |
| Listed | Sector and activity are in the taxonomy |
| Green | Mitigation traffic light, or land-use green practices |
| Amber | Mitigation transition class, or land-use transitional practices |
| Red | Printed ineligible class. Wording clashes with “listed eligibility”; keep the clash visible |
| Automatically eligible | Adaptation mode 3, or a card that uses those words |
| Aligned | Substantial contribution, generic and specific DNSH, and MSS all demonstrated |
| Incomplete | A required demonstration is absent. This is the Rethink Carbon control that a blank is not a pass. The edition requires demonstration and does not define a numeric incomplete score |

Non-alignment is not a credit rejection (PGT-SRC-02, pages 5–6). ESRM risk ratings are not one of these outcomes.

## 7. Implication for a later module

The assessment record needs a pathway identifier, the official activity code, the listed flag, the substantial-contribution mode or traffic-light class, separate DNSH and MSS results, and the evidence references. One percentage across pathways would contradict the FAQ statement that a taxonomy is not a rating system, and would hide the four figures.

No engine, route, or table is created in this phase.

# PGT activity register

**Methodology:** Pakistan Green Taxonomy, 2025 Edition (`PGT-SRC-01`).
**Phase:** PGT.1B extraction. This register identifies activities. It does not encode thresholds, traffic-light tests, or classification logic.

The machine-readable catalogues are research files, not application modules:

- `docs/pgt/pgt-2025-activities.json` — 146 activities, including WAS3. SDG numbers from the Compass are on each coded activity. Tourism subactivities sit on TO2 and TO3 and are not separate parent activities.
- `docs/pgt/pgt-2025-land-use-practices.json` — 104 land-use practice entries under the seven land-use activity groups.

Nothing in `src/` imports these files. They are not part of the production bundle.

## How to read a catalogue record

| Field | Meaning |
|---|---|
| `id` | Stable internal identifier, `pgt2025:{pathway}:{code}`. Practice ids append `:practice:{nnn}` |
| `official_code` | Code printed on the activity card. Forestry uses `F.1` |
| `code_aliases` | Printed strings that point at the same card. `F.1` has alias `F1` |
| `title` | Title printed on the activity card |
| `sector` / `subsector` | `specified`, `not_specified`, or, for a code, `not_applicable` |
| `pathway` | One of the four assessment pathways. Pathways are not merged |
| `environmental_objectives` | `specified` with the printed wording, or `specified_for_pathway` when the card does not repeat the objective |
| `classification_codes` | ISIC and PSIC as printed. Where the card prints one column, both sides stay `not_separated` |
| `description` | Official activity description. `not_specified` when the card has no separate description |
| `substantial_contribution_modes` | Which assessment mode the card uses. The criteria text is not copied here |
| `green_criteria`, `amber_criteria`, `red_criteria` | `specified`, `not_applicable`, or `not_specified`. The threshold text is not stored |
| `direct_or_automatic_eligibility` | `specified` or `not_specified` |
| `specific_dnsh` | `specified` or `not_specified`. Generic DNSH remains Table 1 and is not repeated on each row |
| `referenced_activity_codes` | Codes printed as cross-references. Criteria are not copied from the target card |
| `source_id` | `PGT-SRC-01` |
| `printed_pages` | Pages of the activity card. Practice pages are the parent card’s page span |
| `methodology_version` | `2025 Edition` |
| `discrepancy_ids` | Open items from the discrepancy register that touch this card |
| `extraction_status` | `extracted` |
| `validation_status` | `checked_in_pgt_1b` |

`not_specified` means the card does not say. `not_applicable` means the card marks the item N.A. Those two values are kept apart.

## Counts

| Pathway | Activities |
|---|---|
| Climate change mitigation | 55 |
| Climate change adaptation | 77 |
| Land use (activity groups) | 7 |
| Tourism | 7 |
| **Total** | **146** |

Mitigation by sector: Manufacturing 15, Transport 9, Energy 14, Construction 4, Water and waste 11 (Waste W1–W6, Water W7–W11), Information and communications technology 2.

Adaptation by sector: Water 21, Transport 5, Information and communications technology 9, Construction 12, Disaster risk management 11, Manufacturing 7, Energy 6, Waste 6 (WSA1–WSA5 and WAS3).

Land-use groups: Agriculture 2 (A1, A2), Forestry 3 (F.1, F2, F3), Fishing and aquaculture 2 (FA1, FA2).

WAS3, on page 126, is the adaptation card that brings the coded total to 77. The FAQ still lists waste as 5. That difference remains PGT-DISC-01.

## Activity index

| Code | Title | Pathway | Sector | Subsector | Pages |
|---|---|---|---|---|---|
| M1 | Manufacture of basic chemicals | Climate change mitigation | Manufacturing | — | 41, 42 |
| M2 | Manufacture of cement | Climate change mitigation | Manufacturing | — | 42, 43 |
| M3 | Manufacture of iron and steel | Climate change mitigation | Manufacturing | — | 44, 45 |
| M4 | Manufacture of aluminium | Climate change mitigation | Manufacturing | — | 45 |
| M5 | Manufacture of plastics in primary form | Climate change mitigation | Manufacturing | — | 46 |
| M6 | Manufacture of batteries | Climate change mitigation | Manufacturing | — | 47 |
| M7 | Manufacture of renewable energy technologies | Climate change mitigation | Manufacturing | — | 48 |
| M8 | Manufacture of low-carbon technologies for transport | Climate change mitigation | Manufacturing | — | 49 |
| M9 | Manufacture of energy-efficient equipment for buildings | Climate change mitigation | Manufacturing | — | 50, 51 |
| M10 | Manufacture of other low-carbon technologies | Climate change mitigation | Manufacturing | — | 51 |
| M11 | Manufacture of textiles | Climate change mitigation | Manufacturing | — | 52 |
| M12 | Manufacture of bricks | Climate change mitigation | Manufacturing | — | 53, 54 |
| M13 | Research and development and professional services | Climate change mitigation | Manufacturing | — | 54 |
| M14 | General guidance for other manufacturing industries | Climate change mitigation | Manufacturing | — | 55, 56 |
| M15 | Carbon capture, utilisation, and storage (CCUS), including transport | Climate change mitigation | Manufacturing | — | 56, 57 |
| T1 | Public transport in urban and rural areas (passengers) | Climate change mitigation | Transport | — | 58, 59 |
| T2 | Micromobility (other land transport) | Climate change mitigation | Transport | — | 59, 60 |
| T3 | Interurban transport (cargo and passengers) | Climate change mitigation | Transport | — | 60, 61 |
| T4 | Low-carbon transport infrastructure | Climate change mitigation | Transport | — | 61, 62 |
| T5 | Sea and coastal water transport (cargo and passengers) | Climate change mitigation | Transport | — | 62, 63 |
| T6 | Inland water transport (cargo and passengers) | Climate change mitigation | Transport | — | 64 |
| T7 | Freight and passenger air transport | Climate change mitigation | Transport | — | 65, 66 |
| T8 | Transport by passenger cars and light commercial vehicles | Climate change mitigation | Transport | — | 66 |
| T9 | Research and development—professional services | Climate change mitigation | Transport | — | 66, 67 |
| E1 | Energy from solar photovoltaic and concentrated solar power (including electricity, heating, cooling) | Climate change mitigation | Energy | — | 68, 69 |
| E2 | Electricity generation from wind power | Climate change mitigation | Energy | — | 69, 70 |
| E3 | Electricity generation from hydropower | Climate change mitigation | Energy | — | 70, 71 |
| E4 | Geothermal energy generation (including electricity, heating, cooling) | Climate change mitigation | Energy | — | 72 |
| E5 | Bioenergy power generation (including electricity, heating, cooling) | Climate change mitigation | Energy | — | 72, 73 |
| E6 | Electricity generation from ocean energy | Climate change mitigation | Energy | — | 73 |
| E7 | Electricity generation from hydrogen or its derivatives (e.g., ammonia) | Climate change mitigation | Energy | — | 74 |
| E8 | Transmission and distribution of electricity | Climate change mitigation | Energy | — | 74, 75, 76 |
| E9 | Transmission and distribution of renewable and low-carbon gases | Climate change mitigation | Energy | — | 76, 77 |
| E10 | Energy storage | Climate change mitigation | Energy | — | 77 |
| E11 | Low-carbon hydrogen production | Climate change mitigation | Energy | — | 77, 78 |
| E12 | Production of heating and cooling using waste heat | Climate change mitigation | Energy | — | 78 |
| E13 | District heating and cooling systems | Climate change mitigation | Energy | — | 78, 79 |
| E14 | Research and development and professional services | Climate change mitigation | Energy | — | 79 |
| B1 | Construction of new buildings | Climate change mitigation | Construction | — | 80, 81, 82 |
| B2 | Renovation of existing buildings | Climate change mitigation | Construction | — | 83, 84 |
| B3 | Individual measures and professional services | Climate change mitigation | Construction | — | 84, 85, 86, 87 |
| B4 | Acquisition or ownership of buildings | Climate change mitigation | Construction | — | 87, 88 |
| W1 | Collection and transport of non-hazardous waste | Climate change mitigation | Water and waste | Waste | 88, 89 |
| W2 | Biowaste treatment: composting of biowaste | Climate change mitigation | Water and waste | Waste | 89, 90 |
| W3 | Biowaste treatment: anaerobic digestion | Climate change mitigation | Water and waste | Waste | 90, 91, 92 |
| W4 | Landfill gas capture and use | Climate change mitigation | Water and waste | Waste | 92, 93 |
| W5 | Material recovery facilities | Climate change mitigation | Water and waste | Waste | 93 |
| W6 | Research and development and professional services | Climate change mitigation | Water and waste | Waste | 93, 94 |
| W7 | Construction, extension, and operation of new and existing water collection, distribution, and treatment systems | Climate change mitigation | Water and waste | Water | 95, 96, 97 |
| W8 | Construction and renewal of sanitary sewer systems | Climate change mitigation | Water and waste | Water | 97 |
| W9 | Wastewater treatment systems | Climate change mitigation | Water and waste | Water | 98, 99 |
| W10 | Investments for efficient water use | Climate change mitigation | Water and waste | Water | 99, 100 |
| W11 | Research and development and professional services | Climate change mitigation | Water and waste | Water | 100 |
| ICT1 | Data processing, storage, transmission, and management | Climate change mitigation | Information and communications technology | — | 102 |
| ICT2 | GHG-related solutions and software | Climate change mitigation | Information and communications technology | — | 103 |
| WA1 | Investments for efficient water use | Climate change adaptation | Water | — | 105 |
| WA2 | Ecosystem improvement projects in water catchment areas (mainly in the Indus River basin) | Climate change adaptation | Water | — | 106 |
| WA3 | Stormwater management | Climate change adaptation | Water | — | 107 |
| WA4 | Nature-based systems for prevention of and protection against drought or flooding | Climate change adaptation | Water | — | 107 |
| WA5 | Wetland restoration | Climate change adaptation | Water | — | 108 |
| WA6 | Sustainable Urban Drainage Systems | Climate change adaptation | Water | — | 109 |
| WA7 | Rainwater harvesting systems | Climate change adaptation | Water | — | 109 |
| WA8 | Expansion of stormwater systems | Climate change adaptation | Water | — | 109 |
| WA9 | Aquifer recharge system with treated rainwater | Climate change adaptation | Water | — | 109 |
| WA10 | Improvements in stormwater treatment infrastructure | Climate change adaptation | Water | — | 110 |
| WA11 | Remote water quality monitoring systems | Climate change adaptation | Water | — | 110 |
| WA12 | Massification of drip irrigation systems in the agricultural sector | Climate change adaptation | Water | — | 110 |
| WA13 | Installation and operation of water management system | Climate change adaptation | Water | — | 110 |
| WA14 | Protection of nature and natural capital | Climate change adaptation | Water | — | 110 |
| WA15 | Water management and storage | Climate change adaptation | Water | — | 111 |
| WA16 | Monitoring and meteorological systems | Climate change adaptation | Water | — | 111 |
| WA17 | Early warning systems | Climate change adaptation | Water | — | 111 |
| WA18 | Wastewater treatment systems with nature-based solutions | Climate change adaptation | Water | — | 111 |
| WA19 | Investments to increase the resilience of drinking and wastewater infrastructure | Climate change adaptation | Water | — | 111 |
| WA20 | Emergency systems for water storage and distribution | Climate change adaptation | Water | — | 111 |
| WA21 | Capacity enhancement and awareness raising for water management | Climate change adaptation | Water | — | 112 |
| TA1 | Investments in increasing the physical resilience of transport systems and infrastructure to extreme weather events | Climate change adaptation | Transport | — | 112 |
| TA2 | Restoration of transport infrastructure after extreme events considering the climate vulnerability | Climate change adaptation | Transport | — | 112 |
| TA3 | Research and studies to determine vulnerability factors in transport networks | Climate change adaptation | Transport | — | 113 |
| TA4 | Updating of building standards, maintenance practices, and other building elements, incorporating strategies to enhance resilience | Climate change adaptation | Transport | — | 113 |
| TA5 | Development of airport infrastructure in isolated areas for establishing connectivity within communities when other modes such as land, rail, and river are inadequate | Climate change adaptation | Transport | — | 113 |
| ICTA1 | Telecommunication systems | Climate change adaptation | Information and communications technology | — | 114 |
| ICTA2 | Power demand management of data centres and reduction in their vulnerability to climate change | Climate change adaptation | Information and communications technology | — | 114 |
| ICTA3 | Disaster warning and monitoring systems | Climate change adaptation | Information and communications technology | — | 115 |
| ICTA4 | Intelligent data collection, monitoring, analysis, automation, climate | Climate change adaptation | Information and communications technology | — | 115 |
| ICTA5 | Climate modelling, planning, and resilience of urban infrastructure | Climate change adaptation | Information and communications technology | — | 115 |
| ICTA6 | Climate change research, climate change scenario modelling, urban and coastal flood simulation, climate risk analysis | Climate change adaptation | Information and communications technology | — | 115 |
| ICTA7 | Installation of thermal insulation in data centres to mitigate high temperatures | Climate change adaptation | Information and communications technology | — | 115 |
| ICTA8 | Construction and operation of climate ICT infrastructure for agricultural productivity | Climate change adaptation | Information and communications technology | — | 115 |
| ICTA9 | Modernisation of water pricing | Climate change adaptation | Information and communications technology | — | 116 |
| CA1 | Design and construction of bioclimatic buildings | Climate change adaptation | Construction | — | 116 |
| CA2 | Reinforcement and stability of buildings to withstand hurricanes and severe storms or other climate change effects | Climate change adaptation | Construction | — | 116 |
| CA3 | Improvement of drainage systems (to consider changes in rainfall regimes) | Climate change adaptation | Construction | — | 117 |
| CA4 | Increase in green spaces to reduce heat accumulation, rainwater harvesting, and surface runoff | Climate change adaptation | Construction | — | 117 |
| CA5 | Implementation of green infrastructure | Climate change adaptation | Construction | — | 117 |
| CA6 | Water management, collection, and recycling to compensate for water scarcity | Climate change adaptation | Construction | — | 117 |
| CA7 | Adaptation of existing buildings or intervention to reduce inefficiency in use of resources such as energy and water | Climate change adaptation | Construction | — | 117 |
| CA8 | Coastal protection and reinforcement | Climate change adaptation | Construction | — | 118 |
| CA9 | Construction of wave barriers, dikes, or floodgates that physical risk assessments or other technical studies have shown to be resilient | Climate change adaptation | Construction | — | 118 |
| CA10 | Building of sea walls on low- lying islands to stop coastal erosion | Climate change adaptation | Construction | — | 118 |
| CA11 | Restoration and reinforcement of infrastructure affected by catastrophes due to extreme weather events | Climate change adaptation | Construction | — | 118 |
| CA12 | Development of structures to reinforce or restore resilience of buildings affected by climate change events | Climate change adaptation | Construction | — | 118 |
| DRA1 | Emergency services, including | Climate change adaptation | Disaster risk management | — | 119 |
| DRA2 | Design, construction, extension, rehabilitation, upgrade, and operation of flood risk prevention and protection infrastructure by: | Climate change adaptation | Disaster risk management | — | 120 |
| DRA3 | Mapping existing irrigation infrastructure | Climate change adaptation | Disaster risk management | — | 120 |
| DRA4 | Hydrological modelling and flood-plain mapping and zoning of the Indus River system | Climate change adaptation | Disaster risk management | — | 120 |
| DRA5 | Development of capacity based on remote sensing for monitoring changes in glaciers and snow cover and in land cover in various agro-ecological zones | Climate change adaptation | Disaster risk management | — | 120 |
| DRA6 | Investments to ensure that infrastructure, including telecommunications, power, utilities, and transport, are resilient in the face of climate change impacts, particularly extreme weather events | Climate change adaptation | Disaster risk management | — | 120 |
| DRA7 | Upgrade of public evacuation shelters and provision of comprehensive awareness training to ensure their effective use | Climate change adaptation | Disaster risk management | — | 121 |
| DRA8 | Development of policies such as affordable crop insurance schemes for disaster-related losses | Climate change adaptation | Disaster risk management | — | 121 |
| DRA9 | Emergency and natural disaster monitoring and response systems | Climate change adaptation | Disaster risk management | — | 121 |
| DRA10 | Development and deployment of early warning system for heat waves to reduce associated illnesses and deaths | Climate change adaptation | Disaster risk management | — | 121 |
| DRA11 | Early warning systems, structural interventions, and community preparedness for Glacial Lake Outburst Floods (GLOFs) | Climate change adaptation | Disaster risk management | — | 121 |
| MA1 | Sustainable management of river basins and protection of aquifers | Climate change adaptation | Manufacturing | — | 122 |
| MA2 | Cold storage infrastructure for agricultural raw materials | Climate change adaptation | Manufacturing | — | 122 |
| MA3 | Investments in industrial infrastructure resilient to floods or extreme weather events | Climate change adaptation | Manufacturing | — | 122 |
| MA4 | Development and implementation of sustainable production plans | Climate change adaptation | Manufacturing | — | 122 |
| MA5 | On-site renewable energy production and reduction of grid dependence | Climate change adaptation | Manufacturing | — | 123 |
| MA6 | Production and supply of materials and equipment needed for disaster relief. | Climate change adaptation | Manufacturing | — | 123 |
| MA7 | Implementation of sustainable procurement practices and services to increase supply chain efficiency | Climate change adaptation | Manufacturing | — | 123 |
| EA1 | Underground wiring for electricity transmission and distribution systems in areas vulnerable to storms | Climate change adaptation | Energy | — | 124 |
| EA2 | Water management and storage for hydroelectric plants | Climate change adaptation | Energy | — | 124 |
| EA3 | Investments in increasing resilience of energy systems | Climate change adaptation | Energy | — | 124 |
| EA4 | Flood protection for utility systems | Climate change adaptation | Energy | — | 124 |
| EA5 | Energy demand management systems | Climate change adaptation | Energy | — | 124 |
| EA6 | Energy storage systems | Climate change adaptation | Energy | — | 125 |
| WSA1 | Flood prevention measures in waste management plants | Climate change adaptation | Waste | — | 125 |
| WSA2 | Investments in fire and landslide reduction and control due to increases in temperature or rainfall | Climate change adaptation | Waste | — | 125 |
| WSA3 | Investments to reduce amount of plastic waste entering the marine environment | Climate change adaptation | Waste | — | 125 |
| WAS3 | Implementation of early warning and leakage detection systems | Climate change adaptation | Waste | — | 126 |
| WSA4 | Investments that promote use of organic waste to replace synthetic fertiliser with organic fertiliser | Climate change adaptation | Waste | — | 126 |
| WSA5 | Use of waste for biogas production to replace firewood in rural households, considering minimisation of methane leaks in design and operation | Climate change adaptation | Waste | — | 126 |
| A1 | Perennial and non-perennial crops | Land use, multiple objectives | Agriculture | — | 132, 133, 134, 135 |
| A2 | Animal production | Land use, multiple objectives | Agriculture | — | 136, 137, 138 |
| F.1 | Sustainable forest management | Land use, multiple objectives | Forestry | — | 139, 140, 141 |
| F2 | Forestry plantation | Land use, multiple objectives | Forestry | — | 141, 142, 143 |
| F3 | Conservation, restoration, and maintenance of natural, pristine forests | Land use, multiple objectives | Forestry | — | 143, 144, 145 |
| FA1 | Sustainable aquaculture production | Land use, multiple objectives | Fishing and aquaculture | — | 146, 147, 148 |
| FA2 | Sustainable fishing production | Land use, multiple objectives | Fishing and aquaculture | — | 148, 149 |
| TO1 | Investments Related to the Protected Area Initiative Program | Tourism | Tourism | — | 151 |
| TO2 | Development Of Tourism Infrastructure (Including Buildings and Eco-Friendly Accommodations) | Tourism | Tourism | — | 151 |
| TO3 | Provision of Utility Services: Energy, Water, and Waste in the Tourism Sector | Tourism | Tourism | — | 152 |
| TO4 | Passenger Transport | Tourism | Tourism | — | 152 |
| TO5 | Construction And Operation of Climate Information and Communications Technology Infrastructure for Tourists | Tourism | Tourism | — | 152 |
| TO6 | Retrofit of Coastal Tourism Properties to Increase Climate Resilience | Tourism | Tourism | — | 152 |
| TO7 | Responsible Adventure Tourism – Sustainable Trekking | Tourism | Tourism | — | 153 |

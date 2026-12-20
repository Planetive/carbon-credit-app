export const CLIMATE_RISK_PAGE_DESCRIPTION =
  "Assess the financial impact of climate-related risks across your portfolio.";

export const CLIMATE_RISK_PORTFOLIO_EXPOSURE_NOTE =
  "Climate Risk Analysis uses the portfolio exposure recorded for each counterparty, together with probability of default, loss given default and tenor. Outstanding financing is shown separately and is not treated as exposure at default.";

export const CLIMATE_RISK_FIELD_HELP = {
  portfolioExposure: "The financial exposure included in the selected climate risk analysis.",
  probabilityOfDefault: "The estimated likelihood that a borrower will default over a specified time horizon.",
  lossGivenDefault: "The proportion of exposure expected to be lost if a borrower defaults.",
  exposureAtDefault: "The estimated financial exposure when a borrower defaults.",
  tenor: "The duration or remaining term of a financing agreement, according to the applicable risk calculation.",
  baselineScenario: "A reference scenario against which alternative climate risk scenarios are compared.",
  transitionRisk: "Financial risk arising from changes in climate policies, technology and market conditions.",
} as const;

export const CLIMATE_RISK_INTEGRATION_REQUIREMENTS = [
  "A recorded credit-risk exposure amount, distinct from outstanding financing, before a financing facility can replace the analysis input.",
  "A documented mapping from financing positions to exposure at default, including any credit conversion factor, undrawn commitment treatment and currency basis.",
  "Probability of default, loss given default and tenor on the same analysis unit as the exposure amount.",
  "A confirmed reconciliation rule that counts each registered facility once and never adds a linked legacy exposure a second time.",
  "Reporting-year dating on the analysis input. Stored exposure records are not currently dated by reporting year.",
] as const;

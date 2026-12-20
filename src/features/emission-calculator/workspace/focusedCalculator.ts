/** EPA and DEFRA inventory calculators use the focused workspace. */
export const FOCUSED_CALCULATOR_PATHS = [
  "/emission-calculator-epa",
  "/emission-calculator-uk",
] as const;

export function isFocusedCalculatorPath(pathname: string): boolean {
  return FOCUSED_CALCULATOR_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
}

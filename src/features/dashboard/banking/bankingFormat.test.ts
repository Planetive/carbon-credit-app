import { describe, expect, it } from "vitest";
import { formatCompact, formatExact, formatShare } from "./bankingFormat";

describe("banking display format", () => {
  it("uses K, M and B only for large values and keeps smaller numbers readable", () => {
    expect(formatCompact(0)).toBe("0");
    expect(formatCompact(950)).toBe("950");
    expect(formatCompact(9999)).toBe("9,999");
    expect(formatCompact(12_400)).toBe("12.4K");
    expect(formatCompact(2_500_000)).toBe("2.5M");
    expect(formatCompact(3_200_000_000)).toBe("3.2B");
  });

  it("keeps the exact figure, including a recorded zero, for the tooltip", () => {
    expect(formatExact(12_400, "PKR", 0)).toBe("12,400 PKR");
    expect(formatExact(0, "tCO₂e")).toBe("0 tCO₂e");
    expect(formatExact(null, "tCO₂e")).toBe("Not recorded");
  });

  it("does not round a small positive share down to zero", () => {
    expect(formatShare(1, 10_000)).toBe("0.01%");
    expect(formatShare(9958, 10_000)).toBe("99.58%");
    expect(formatShare(0, 100)).toBe("0%");
    expect(formatShare(50, 100)).toBe("50%");
  });
});

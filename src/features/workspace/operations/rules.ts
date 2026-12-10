/** Client-side checks for the register. The server remains the authority. */

export type TransmitterChoice = "installed" | "absent" | "unknown";

export function meterSubmission(input: {
  transmitter: TransmitterChoice;
  sourceKey: string;
  unit: string;
}): { source_key?: string; unit?: string; transmitter_state: TransmitterChoice } {
  const sourceKey = input.sourceKey.trim();
  if (input.transmitter === "absent") {
    if (sourceKey) {
      throw new Error("An absent transmitter does not get a meter identifier.");
    }
    return { transmitter_state: "absent" };
  }
  if (!sourceKey) {
    throw new Error("Enter the meter or tag identifier from the source record.");
  }
  const unit = input.unit.trim();
  if (!unit) {
    throw new Error("Enter the measurement unit, or mark the unit unknown.");
  }
  return { source_key: sourceKey, unit, transmitter_state: input.transmitter };
}

export function visibleForFacility<T extends { facility_id: string }>(
  rows: T[],
  facilityId: string,
): T[] {
  if (!facilityId || facilityId === "all") return rows;
  return rows.filter((row) => row.facility_id === facilityId);
}

export function quantitySubmission(input: {
  state: string;
  quantity: string;
  unit: string;
}): { quantity_state: string; quantity: string | null; unit: string | null } {
  const quantity = input.quantity.trim();
  const unit = input.unit.trim();
  if (quantity === "-" || quantity === "—" || quantity === "–") {
    throw new Error("A dash is not zero and is not confirmed no operation.");
  }
  if (input.state === "reported") {
    if (!quantity || !/^\d+(\.\d+)?$/.test(quantity)) {
      throw new Error("Enter the reported quantity.");
    }
    if (quantity === "0") {
      throw new Error("Use explicit zero for a reported zero. A blank quantity stays missing.");
    }
    if (!unit) throw new Error("Enter the reported unit.");
    return { quantity_state: "reported", quantity, unit };
  }
  if (input.state === "explicit_zero") {
    if (quantity && quantity !== "0") throw new Error("Explicit zero stores 0.");
    if (!unit) throw new Error("Enter the unit that applies to the explicit zero.");
    return { quantity_state: "explicit_zero", quantity: "0", unit };
  }
  if (
    input.state === "missing" ||
    input.state === "unknown" ||
    input.state === "not_applicable" ||
    input.state === "no_operation_confirmed" ||
    input.state === "token_unresolved"
  ) {
    if (quantity) {
      throw new Error("A missing, unknown, or not applicable quantity does not store a number.");
    }
    return { quantity_state: input.state, quantity: null, unit: unit || null };
  }
  throw new Error("Choose a quantity state.");
}

export function monthPeriod(month: string): { period_start: string; period_end: string } {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) throw new Error("Choose a reporting month.");
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > 12) throw new Error("Choose a reporting month.");
  const last = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const paddedMonth = String(monthNumber).padStart(2, "0");
  const paddedDay = String(last).padStart(2, "0");
  return {
    period_start: `${year}-${paddedMonth}-01`,
    period_end: `${year}-${paddedMonth}-${paddedDay}`,
  };
}

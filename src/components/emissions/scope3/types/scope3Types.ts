import { Supplier } from "../types";
import { DisposalMethod } from "../wasteTypes";
import { FuelType } from "../../shared/types";
export type {
  OtherSourceRow,
  ProcessingSoldProductsRow,
  UseOfSoldProductsRow,
} from "@/features/emission-calculator/scope3/categories/processing-use-of-sold-products/types";

// Row-based state interfaces for all Scope 3 categories

export interface PurchasedGoodsRow {
  id: string;
  dbId?: string;
  isExisting?: boolean;
  supplier: Supplier | null;
  amountSpent: number | undefined;
  emissions: number | undefined;
}

export interface CapitalGoodsRow {
  id: string;
  dbId?: string;
  isExisting?: boolean;
  supplier: Supplier | null;
  amount: number | undefined;
  emissions: number | undefined;
}

export interface UpstreamTransportRow {
  id: string;
  dbId?: string;
  isExisting?: boolean;
  vehicleTypeId: string;
  distance: number | undefined;
  weight: number | undefined;
  emissions: number | undefined;
}

export interface DownstreamTransportRow {
  id: string;
  // Database id can be string (UUID) or number depending on table definition
  dbId?: string | number;
  isExisting?: boolean;
  vehicleTypeId: string;
  distance: number | undefined;
  weight: number | undefined;
  emissions: number | undefined;
}

export interface WasteGeneratedRow {
  id: string;
  dbId?: string | number;
  isExisting?: boolean;
  materialId: string;
  volume: number | undefined;
  disposalMethod: DisposalMethod | "";
  emissions: number | undefined;
}

export interface BusinessTravelRow {
  id: string;
  dbId?: string | number;
  isExisting?: boolean;
  travelTypeId: string;
  distance: number | undefined;
  emissions: number | undefined;
}

export type CommuteDistanceBasis = "annual_total" | "one_way" | "round_trip";

export interface EmployeeCommutingRow {
  id: string;
  dbId?: string | number;
  isExisting?: boolean;
  travelTypeId: string;
  distance: number | undefined;
  /** annual_total = distance already annual; one_way doubles per day; round_trip does not. */
  distanceBasis?: CommuteDistanceBasis;
  workingDaysPerYear?: number | undefined;
  employees: number | undefined;
  emissions: number | undefined;
}

export type InvestmentLineType = "equity" | "financed";

export interface InvestmentRow {
  id: string;
  dbId?: string;
  isExisting?: boolean;
  companyName: string;
  emissions: number | undefined;
  percentage: number | undefined;
  calculatedEmissions: number | undefined;
  lineType?: InvestmentLineType;
  linkedEmissionCalculationId?: string | null;
  linkedFinanceEmissionCalculationId?: string | null;
  linkedFinancedEmissionsId?: string | null;
}

export interface EndOfLifeRow {
  id: string;
  dbId?: string | number;
  isExisting?: boolean;
  materialId: string;
  volume: number | undefined;
  disposalMethod: DisposalMethod | "";
  recycle: number | undefined;
  composition: string;
  emissions: number | undefined;
}

export type FuelEnergyActivityType = "A" | "B" | "C";
export type FuelEnergyPurchasedType =
  | "electricity"
  | "district_heat_steam"
  | "onsite_heat_steam";

export interface FuelEnergyRow {
  id: string;
  dbId?: string;
  isExisting?: boolean;
  /** GHG Protocol Category 3 activity letter. */
  activityType?: FuelEnergyActivityType | "";
  purchasedEnergyType?: FuelEnergyPurchasedType | "";
  /** DESNZ Level-3 fuel name (Activity A). */
  fuelType?: string;
  quantity?: number;
  unit?: string;
  country?: string;
  gridRegion?: string;
  factorBoundary?: string;
  linkedScope2ActivityId?: string;
  linkedScope1ActivityId?: string;
  factorSource?: string;
  emissions?: number;
  /** Legacy notes fields — preserved separately from verified A/B/C rows. */
  extraction: string;
  distance: number | undefined;
  refining: string;
  isNoteOnly?: boolean;
}

export interface TransportRow {
  id: string;
  activity?: string;
  vehicleTypeName?: string;
  unit?: string;
  distance?: number;
  factor?: number;
  emissions?: number;
}

export interface RefrigerantRow {
  id: string;
  refrigerantType?: string;
  quantity?: number;
  factor?: number;
  emissions?: number;
}


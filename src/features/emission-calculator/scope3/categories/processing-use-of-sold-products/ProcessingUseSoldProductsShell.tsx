import React from "react";
import type { EmissionData } from "@/components/emissions/shared/types";
import { ProcessingProductTypeSelector } from "./ProcessingProductTypeSelector";
import { VerifiedSoldProductsSection } from "./VerifiedSoldProductsSection";
import { useSoldProductsSelection } from "./hooks/useSoldProductsSelection";

type Props = {
  setEmissionData: React.Dispatch<React.SetStateAction<EmissionData>>;
  onSaveAndNext?: () => void;
  companyContext?: boolean;
  counterpartyId?: string;
  framework?: "uk" | "epa";
};

export const ProcessingUseSoldProductsShell: React.FC<Props> = ({
  setEmissionData,
  onSaveAndNext,
  companyContext = false,
  counterpartyId,
  framework = "uk",
}) => {
  const {
    productType,
    isAnimating,
    onSelectIntermediate,
    onSelectFinal,
    onBackToSelection,
  } = useSoldProductsSelection();

  if (!productType) {
    return (
      <ProcessingProductTypeSelector
        isAnimating={isAnimating}
        onSelectIntermediate={onSelectIntermediate}
        onSelectFinal={onSelectFinal}
      />
    );
  }

  return (
    <VerifiedSoldProductsSection
      productType={productType}
      framework={framework}
      companyContext={companyContext}
      counterpartyId={counterpartyId}
      setEmissionData={setEmissionData}
      onSaveAndNext={onSaveAndNext}
      onBack={onBackToSelection}
    />
  );
};

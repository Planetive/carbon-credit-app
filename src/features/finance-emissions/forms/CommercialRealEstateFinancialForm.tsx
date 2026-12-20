import React from 'react';
import { FormattedNumberInput } from "@/components/shared/finance/FormattedNumberInput";
import { FIELD_INPUT, FieldGrid, FormField, InputSection } from "./InputLayout";

interface CommercialRealEstateFinancialFormProps {
  outstandingLoan: number | null;
  onUpdateOutstandingLoan: (value: number | null) => void;
  outstandingLocked?: boolean;
  currencyLabel?: string;
}

export const CommercialRealEstateFinancialForm: React.FC<CommercialRealEstateFinancialFormProps> = ({
  outstandingLoan,
  onUpdateOutstandingLoan,
  outstandingLocked = false,
  currencyLabel = "PKR",
}) => {
  return (
    <InputSection title="Loan" description="Outstanding amount used in the attribution factor">
      <FieldGrid>
        <FormField
          label="Outstanding amount"
          unit={currencyLabel}
          tooltip="How much is currently owed on the commercial real estate loan"
        >
          <FormattedNumberInput
            id="outstanding-loan"
            value={outstandingLoan}
            onChange={onUpdateOutstandingLoan}
            onClear={() => onUpdateOutstandingLoan(null)}
            placeholder="Enter amount"
            className={FIELD_INPUT}
            disabled={outstandingLocked}
          />
        </FormField>
      </FieldGrid>
    </InputSection>
  );
};

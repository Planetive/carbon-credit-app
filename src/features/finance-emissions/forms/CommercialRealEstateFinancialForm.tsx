import React from 'react';
import { FormattedNumberInput } from "@/components/shared/finance/FormattedNumberInput";
import { FIELD_INPUT, FieldGrid, FormField, InputSection } from "./InputLayout";

interface CommercialRealEstateFinancialFormProps {
  outstandingLoan: number | null;
  onUpdateOutstandingLoan: (value: number | null) => void;
}

export const CommercialRealEstateFinancialForm: React.FC<CommercialRealEstateFinancialFormProps> = ({
  outstandingLoan,
  onUpdateOutstandingLoan
}) => {
  return (
    <InputSection title="Loan" description="Outstanding amount used in the attribution factor">
      <FieldGrid>
        <FormField
          label="Outstanding amount"
          unit="PKR"
          tooltip="How much is currently owed on the commercial real estate loan"
        >
          <FormattedNumberInput
            id="outstanding-loan"
            placeholder="0"
            value={outstandingLoan}
            onChange={onUpdateOutstandingLoan}
            onClear={() => onUpdateOutstandingLoan(null)}
            placeholder="Enter amount"
            className={FIELD_INPUT}
          />
        </FormField>
      </FieldGrid>
    </InputSection>
  );
};

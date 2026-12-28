// ---------------------------------------------------------------------
// "Country and currency" in the settings form on the Pricing page: what
// makes the panel and the website fit the country the business is in.
// ---------------------------------------------------------------------
import { useState } from "react";
import { useFormikContext } from "formik";
import { SearchSelectField, SelectField } from "@/components/form/FormFields";
import { InfoCard } from "@/components/shared/InfoCard";
import { FieldGroup } from "@/components/ui/field";
import type { RentalSettings } from "@/types/database";
import {
  buildCountryOptions,
  buildCurrencyOptions,
  buildTimeZoneOptions,
  DISTANCE_UNIT_OPTIONS,
  MONTH_OPTIONS,
} from "./regionOptions";

// The fields of the form this card reads.
interface RegionValues {
  currency_code: string;
  distance_unit: string;
}

export function RegionFields({ settings }: { settings: RentalSettings }) {
  const { values } = useFormikContext<RegionValues>();
  // Long lists that never change: built once.
  const [countries] = useState(buildCountryOptions);
  const [currencies] = useState(buildCurrencyOptions);
  const [timeZones] = useState(() => buildTimeZoneOptions(settings.time_zone));

  const unitsChanged =
    values.currency_code !== settings.currency_code ||
    values.distance_unit !== settings.distance_unit;

  return (
    <InfoCard title="Country and currency">
      <FieldGroup className="gap-4">
        <p className="text-sm text-muted-foreground">
          Used everywhere in this panel and on the website.
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SearchSelectField
            name="country_code"
            label="Country"
            options={countries}
            help="Decides how numbers and money are written."
          />
          <SearchSelectField name="currency_code" label="Currency" options={currencies} />
          <SearchSelectField
            name="time_zone"
            label="Time zone"
            options={timeZones}
            help="Opening hours, pickup and return times, and the days in reports use it. Bookings keep the same moment, so their clock times change with it."
          />
          <SelectField name="distance_unit" label="Distances" options={DISTANCE_UNIT_OPTIONS} />
          <SelectField
            name="financial_year_start_month"
            label="Financial year starts in"
            help="For the financial year periods on the Reports and Analytics pages."
            options={MONTH_OPTIONS}
          />
        </div>
        {unitsChanged && (
          <p role="status" className="text-sm text-amber-600 dark:text-amber-400">
            Prices, payments and odometer readings already saved are not converted: 100 stays 100 in
            the new currency or unit. Check the car prices and fees after saving. Issued invoices
            keep their own currency.
          </p>
        )}
      </FieldGroup>
    </InfoCard>
  );
}

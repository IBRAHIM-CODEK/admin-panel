// ---------------------------------------------------------------------
// The choices in "Country and currency" on the Pricing page. The browser
// knows the currencies, the time zones and every name; it has no list of
// countries, so the ISO 3166 codes are written out here.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/types/options";

const COUNTRY_CODES =
  "AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK " +
  "FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS " +
  "IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK " +
  "ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL " +
  "PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC " +
  "TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW";

function byLabel(first: SelectOption, second: SelectOption): number {
  return first.label.localeCompare(second.label);
}

// "Pakistan", A to Z.
export function buildCountryOptions(): SelectOption[] {
  const names = new Intl.DisplayNames("en", { type: "region" });
  return COUNTRY_CODES.split(" ")
    .map((code) => ({ value: code, label: names.of(code) ?? code }))
    .sort(byLabel);
}

// "Pakistani Rupee (PKR)", A to Z.
export function buildCurrencyOptions(): SelectOption[] {
  const names = new Intl.DisplayNames("en", { type: "currency" });
  return Intl.supportedValuesOf("currency")
    .map((code) => ({ value: code, label: `${names.of(code) ?? code} (${code})` }))
    .sort(byLabel);
}

// "Asia/Karachi". The saved one is added when this browser spells it
// differently (Asia/Kolkata is Asia/Calcutta in some).
export function buildTimeZoneOptions(savedZone: string): SelectOption[] {
  const zones = new Set(["UTC", savedZone, ...Intl.supportedValuesOf("timeZone")]);
  return [...zones]
    .map((zone) => ({ value: zone, label: zone.replaceAll("_", " ") }))
    .sort(byLabel);
}

export const DISTANCE_UNIT_OPTIONS: SelectOption[] = [
  { value: "km", label: "Kilometres" },
  { value: "mi", label: "Miles" },
];

export const MONTH_OPTIONS: SelectOption[] = [
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

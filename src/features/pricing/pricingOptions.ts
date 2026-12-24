// ---------------------------------------------------------------------
// Choices and wording for pricing rules.
// ---------------------------------------------------------------------
import { formatDate } from "@/lib/format";
import type { PricingRule, PricingRuleKind } from "@/types/database";
import type { SelectOption } from "@/types/options";

export const PRICING_RULE_KIND_OPTIONS: SelectOption[] = [
  { value: "season", label: "Season (pickup between two dates)" },
  { value: "weekend", label: "Weekend (pickup on Friday or Saturday)" },
  { value: "long_rental", label: "Long rental (at least a number of days)" },
];

// Short names for the table.
const KIND_NAMES: Record<PricingRuleKind, string> = {
  season: "Season",
  weekend: "Weekend",
  long_rental: "Long rental",
};

export function getRuleKindName(kind: PricingRuleKind): string {
  return KIND_NAMES[kind];
}

// "+15%" or "-10%"
export function formatPercentChange(percent: number): string {
  if (percent > 0) {
    return `+${percent}%`;
  }
  return `${percent}%`;
}

// When the rule applies, in words, e.g. "Pickups 1 Dec 2026 – 31 Jan 2027".
export function describeRuleTiming(rule: PricingRule): string {
  if (rule.kind === "season") {
    return `Pickups ${formatDate(rule.starts_on)} – ${formatDate(rule.ends_on)}`;
  }
  if (rule.kind === "weekend") {
    return "Pickups on Friday or Saturday";
  }
  return `Rentals of ${rule.min_days} days or more`;
}

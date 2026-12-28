// ---------------------------------------------------------------------
// Pricing page (needs pricing.manage):
//   - pricing rules that change the price per day (seasons, weekends,
//     long rentals)
//   - the rental fees and the rental agreement
// Rules are never deleted, only turned off, because bookings name the
// rules that priced them.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InfoCard } from "@/components/shared/InfoCard";
import { PageHeader } from "@/components/shared/PageHeader";
import { ReasonDialog } from "@/components/shared/ReasonDialog";
import { SelectableRow } from "@/components/shared/SelectableRow";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { getCategoryLabel } from "@/features/cars/carOptions";
import { PricingRuleFormDialog } from "@/features/pricing/PricingRuleFormDialog";
import { RentalSettingsForm } from "@/features/pricing/RentalSettingsForm";
import {
  describeRuleTiming,
  formatPercentChange,
  getRuleKindName,
} from "@/features/pricing/pricingOptions";
import { getErrorMessage } from "@/lib/errors";
import { requirePermission } from "@/lib/routeGuards";
import { fetchBranches } from "@/services/branchesService";
import { fetchPricingRules, setPricingRuleActive } from "@/services/pricingService";
import { fetchRentalSettings } from "@/services/rentalService";
import type { Branch, PricingRule, RentalSettings } from "@/types/database";
import type { LoadStatus } from "@/types/lists";
import { setRegion } from "@/lib/region";

export const Route = createFileRoute("/_main/Pricing")({
  beforeLoad: () => requirePermission("pricing.manage"),
  component: PricingPage,
});

const COLUMN_COUNT = 6;

function PricingPage() {
  const [rules, setRules] = useState<PricingRule[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [settings, setSettings] = useState<RentalSettings | null>(null);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("loading");
  const [errorMessage, setErrorMessage] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<PricingRule | null>(null);
  // The rule being turned on or off (asks for a reason first).
  const [switchingRule, setSwitchingRule] = useState<PricingRule | null>(null);

  async function loadPage() {
    try {
      const [ruleList, branchList, rentalSettings] = await Promise.all([
        fetchPricingRules(),
        fetchBranches(),
        fetchRentalSettings(),
      ]);
      // Everything shown from now on uses the saved country and currency.
      setRegion(rentalSettings);
      setRules(ruleList);
      setBranches(branchList);
      setSettings(rentalSettings);
      setLoadStatus("succeeded");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      setLoadStatus("failed");
    }
  }

  useEffect(() => {
    // The linter can't see that loadPage only sets state after its await.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadPage();
  }, []);

  function getBranchName(branchId: string | null): string {
    if (branchId === null) {
      return "Every branch";
    }
    const branch = branches.find((item) => item.id === branchId);
    if (branch === undefined) {
      return "Unknown branch";
    }
    return branch.name;
  }

  function openAddForm() {
    setEditingRule(null);
    setFormOpen(true);
  }

  function openEditForm(rule: PricingRule) {
    setEditingRule(rule);
    setFormOpen(true);
  }

  async function switchRule(reason: string) {
    if (switchingRule === null) {
      return;
    }
    try {
      await setPricingRuleActive(switchingRule.id, !switchingRule.is_active, reason);
      if (switchingRule.is_active) {
        toast.success("Pricing rule turned off");
      } else {
        toast.success("Pricing rule turned on");
      }
      setSwitchingRule(null);
      void loadPage();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let tableBody;
  if (loadStatus === "loading") {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rules.length === 0) {
    tableBody = (
      <TableMessageRow
        columns={COLUMN_COUNT}
        message="No pricing rules yet. Every booking uses the car's own price per day."
      />
    );
  } else {
    tableBody = rules.map((rule) => {
      let status = "off";
      let switchLabel = "Turn on";
      if (rule.is_active) {
        status = "active";
        switchLabel = "Turn off";
      }
      let category = "Every category";
      if (rule.category !== null) {
        category = getCategoryLabel(rule.category);
      }

      let changeClass = "text-emerald-600 dark:text-emerald-400";
      if (rule.percent_change > 0) {
        changeClass = "text-amber-600 dark:text-amber-400";
      }

      return (
        <SelectableRow key={rule.id} onClick={() => openEditForm(rule)}>
          <TableCell>
            <div className="font-medium">{rule.name}</div>
            <div className="text-xs text-muted-foreground">{getRuleKindName(rule.kind)}</div>
          </TableCell>
          <TableCell className={`font-medium ${changeClass}`}>
            {formatPercentChange(rule.percent_change)}
          </TableCell>
          <TableCell className="whitespace-normal text-muted-foreground">
            {describeRuleTiming(rule)}
          </TableCell>
          <TableCell className="whitespace-normal text-muted-foreground">
            <div>{category}</div>
            <div className="text-xs">{getBranchName(rule.branch_id)}</div>
          </TableCell>
          <TableCell>
            <StatusBadge value={status} />
          </TableCell>
          <TableCell className="text-right">
            <Button
              variant="outline"
              size="sm"
              title="Rules are never deleted, so bookings can still show which rule priced them"
              onClick={(event) => {
                // Don't also open the edit form.
                event.stopPropagation();
                setSwitchingRule(rule);
              }}
            >
              {switchLabel}
            </Button>
          </TableCell>
        </SelectableRow>
      );
    });
  }

  let switchTitle = "Turn this rule on?";
  let switchDescription = "New bookings that match it will get this price change.";
  let switchConfirm = "Turn on";
  if (switchingRule !== null && switchingRule.is_active) {
    switchTitle = "Turn this rule off?";
    switchDescription =
      "New bookings won't get this price change. Bookings already made keep their price.";
    switchConfirm = "Turn off";
  }

  return (
    <>
      <PageHeader
        title="Pricing"
        description="Rules that change the price per day, the fees added when a car comes back, and the rental agreement."
        actions={
          <Button onClick={openAddForm}>
            <PlusIcon />
            Add rule
          </Button>
        }
      />

      <div className="flex flex-col gap-6">
        <InfoCard title="Pricing rules">
          <p className="mb-3 text-sm text-muted-foreground">
            Seasons and weekend rules add up. For long rentals only the biggest matching tier
            counts. Click on a rule to edit it.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rule</TableHead>
                <TableHead>Change</TableHead>
                <TableHead>When</TableHead>
                <TableHead>Cars and branch</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>{tableBody}</TableBody>
          </Table>
        </InfoCard>

        {settings !== null && (
          <RentalSettingsForm settings={settings} onSaved={() => void loadPage()} />
        )}
      </div>

      {formOpen && (
        <PricingRuleFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          rule={editingRule}
          branches={branches}
          onSaved={() => void loadPage()}
        />
      )}

      <ReasonDialog
        open={switchingRule !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSwitchingRule(null);
          }
        }}
        title={switchTitle}
        description={switchDescription}
        confirmLabel={switchConfirm}
        onConfirm={switchRule}
      />
    </>
  );
}

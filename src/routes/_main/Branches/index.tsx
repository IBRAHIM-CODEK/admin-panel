// ---------------------------------------------------------------------
// Branches page: the places where customers pick up and return cars.
// There are only a handful, so the list lives in this page's state
// (no Redux slice, no paging). Clicking a branch opens its page (hours,
// today's pickups and returns, cars and transfers).
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/PageHeader";
import { ArrowColumnHead, LinkRow } from "@/components/shared/LinkRow";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { BranchFormDialog } from "@/features/branches/BranchFormDialog";
import { getErrorMessage } from "@/lib/errors";
import { showValue } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import { fetchBranches } from "@/services/branchesService";
import type { BranchWithCarCount } from "@/services/branchesService";
import { useHasPermission } from "@/store/hooks";
import type { LoadStatus } from "@/types/lists";

export const Route = createFileRoute("/_main/Branches/")({
  beforeLoad: () => requirePermission("branches.read"),
  component: BranchesPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 6;

function BranchesPage() {
  const canEdit = useHasPermission("branches.write");

  const [branches, setBranches] = useState<BranchWithCarCount[]>([]);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("loading");
  const [errorMessage, setErrorMessage] = useState("");

  // The "Add branch" form. Branches are edited on their own page.
  const [formOpen, setFormOpen] = useState(false);

  async function loadBranches() {
    try {
      const result = await fetchBranches();
      setBranches(result);
      setLoadStatus("succeeded");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      setLoadStatus("failed");
    }
  }

  // Load the list once when the page opens.
  useEffect(() => {
    // The linter can't see that loadBranches only sets state after its await.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadBranches();
  }, []);

  let tableBody;
  if (loadStatus === "loading") {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (branches.length === 0) {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message="No branches yet." />;
  } else {
    tableBody = branches.map((branch) => {
      let status = "closed";
      if (branch.is_active) {
        status = "active";
      }

      const cells = (
        <>
          <TableCell className="font-medium">
            <Link to="/Branches/$branchId" params={{ branchId: branch.id }}>
              {branch.name}
            </Link>
          </TableCell>
          <TableCell>
            <div>{branch.address}</div>
            <div className="text-muted-foreground text-xs">{branch.city}</div>
          </TableCell>
          <TableCell className="text-muted-foreground">{showValue(branch.opening_hours)}</TableCell>
          <TableCell>{branch.carCount}</TableCell>
          <TableCell>
            <StatusBadge value={status} />
          </TableCell>
        </>
      );

      return (
        <LinkRow key={branch.id} href={`/Branches/${branch.id}`}>
          {cells}
        </LinkRow>
      );
    });
  }

  let actions = null;
  if (canEdit) {
    actions = (
      <Button onClick={() => setFormOpen(true)}>
        <PlusIcon />
        Add branch
      </Button>
    );
  }

  return (
    <>
      <PageHeader
        title="Branches"
        description="Where customers pick up and return cars. Click on a branch to see its day, cars and transfers."
        actions={actions}
      />

      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Opening hours</TableHead>
              <TableHead>Cars</TableHead>
              <TableHead>Status</TableHead>
              <ArrowColumnHead />
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>
      </TableCard>

      {formOpen && (
        <BranchFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          branch={null}
          onSaved={() => void loadBranches()}
        />
      )}
    </>
  );
}

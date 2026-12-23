// ---------------------------------------------------------------------
// Verification page: identity documents waiting for review.
// Click a row to see the document and approve or reject it.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SelectableRow } from "@/components/shared/SelectableRow";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { AddVerificationRequestDialog } from "@/features/verification/AddVerificationRequestDialog";
import { SearchInput } from "@/components/shared/SearchInput";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { ReviewDialog } from "@/features/verification/ReviewDialog";
import {
  DOCUMENT_TYPE_FILTER_OPTIONS,
  VERIFICATION_STATUS_FILTER_OPTIONS,
} from "@/features/verification/verificationOptions";
import { formatDate, formatLabel } from "@/lib/format";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import {
  loadVerifications,
  setVerificationDocumentFilter,
  setVerificationPage,
  setVerificationSearch,
  setVerificationStatusFilter,
} from "@/store/slices/verificationSlice";
import type { VerificationRow } from "@/services/verificationService";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Verification")({
  beforeLoad: () => requirePermission("verification.read"),
  component: VerificationPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 5;

function VerificationPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.verification,
  );
  const canReview = useHasPermission("verification.review");
  const [addOpen, setAddOpen] = useState(false);

  // The request open in the review dialog (null = dialog closed).
  const [selectedRequest, setSelectedRequest] = useState<VerificationRow | null>(null);

  useEffect(() => {
    void dispatch(loadVerifications(filters));
  }, [dispatch, filters]);

  function reloadTable() {
    void dispatch(loadVerifications(filters));
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = (
      <TableMessageRow
        columns={COLUMN_COUNT}
        message="No verification requests match these filters."
      />
    );
  } else {
    tableBody = rows.map((request) => {
      let userName = "Unknown user";
      let userEmail = "";
      if (request.user !== null) {
        userName = request.user.full_name;
        userEmail = request.user.email;
      }

      return (
        <SelectableRow key={request.id} onClick={() => setSelectedRequest(request)}>
          <TableCell>
            <div className="flex flex-col">
              <span className="font-medium">{userName}</span>
              <span className="text-xs text-muted-foreground">{userEmail}</span>
            </div>
          </TableCell>
          <TableCell>{formatLabel(request.document_type)}</TableCell>
          <TableCell>{request.document_number}</TableCell>
          <TableCell>
            <StatusBadge value={request.status} />
          </TableCell>
          <TableCell className="text-muted-foreground">{formatDate(request.created_at)}</TableCell>
        </SelectableRow>
      );
    });
  }

  return (
    <>
      <PageHeader
        title="Verification"
        description="Identity documents sent by users. Oldest requests are shown first."
        actions={
          canReview && (
            <Button onClick={() => setAddOpen(true)}>
              <PlusIcon data-icon="inline-start" />
              Add request
            </Button>
          )
        }
      />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search user name"
              onSearch={(text) => dispatch(setVerificationSearch(text))}
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={VERIFICATION_STATUS_FILTER_OPTIONS}
              onChange={(value) => dispatch(setVerificationStatusFilter(value))}
            />
            <FilterSelect
              label="Filter by document"
              value={filters.documentType}
              options={DOCUMENT_TYPE_FILTER_OPTIONS}
              onChange={(value) => dispatch(setVerificationDocumentFilter(value))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Document</TableHead>
              <TableHead>Number</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Sent</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setVerificationPage(page))}
        />
      </TableCard>

      <ReviewDialog
        request={selectedRequest}
        canReview={canReview}
        onClose={() => setSelectedRequest(null)}
        onSaved={reloadTable}
      />

      <AddVerificationRequestDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSaved={reloadTable}
      />
    </>
  );
}

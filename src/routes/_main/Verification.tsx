// ---------------------------------------------------------------------
// Verification page: identity documents waiting for review.
// Click "Review" on a row to approve or reject it.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ClickableRow } from "@/components/shared/ClickableRow";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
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

const COLUMN_COUNT = 6;

function VerificationPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.verification,
  );
  const canReview = useHasPermission("verification.review");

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

      let buttonLabel = "View";
      if (canReview && request.status === "pending") {
        buttonLabel = "Review";
      }

      return (
        <ClickableRow key={request.id} onOpen={() => setSelectedRequest(request)}>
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
          <TableCell className="text-right">
            <Button variant="outline" size="sm" onClick={() => setSelectedRequest(request)}>
              {buttonLabel}
            </Button>
          </TableCell>
        </ClickableRow>
      );
    });
  }

  return (
    <>
      <PageHeader
        title="Verification"
        description="Identity documents sent by users. Oldest requests are shown first."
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
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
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
        onReviewed={reloadTable}
      />
    </>
  );
}

// ---------------------------------------------------------------------
// Payments page: every payment and refund, newest first, filterable by
// kind and status. Payments are recorded on the booking page; this page
// only lists them.
// ---------------------------------------------------------------------
import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowColumnHead } from "@/components/shared/LinkRow";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { PaymentTableRow } from "@/features/payments/PaymentTableRow";
import {
  PAYMENT_KIND_FILTER_OPTIONS,
  PAYMENT_STATUS_FILTER_OPTIONS,
} from "@/features/payments/paymentOptions";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import {
  loadPayments,
  setPaymentsKindFilter,
  setPaymentsPage,
  setPaymentsStatusFilter,
} from "@/store/slices/paymentsSlice";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Payments")({
  beforeLoad: () => requirePermission("payments.read"),
  component: PaymentsPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 9;

function PaymentsPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.payments,
  );
  const canReadBookings = useHasPermission("bookings.read");

  // Load the table again whenever a filter or the page changes.
  useEffect(() => {
    void dispatch(loadPayments(filters));
  }, [dispatch, filters]);

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = (
      <TableMessageRow columns={COLUMN_COUNT} message="No payments match these filters." />
    );
  } else {
    tableBody = rows.map((payment) => (
      <PaymentTableRow key={payment.id} payment={payment} canOpenBooking={canReadBookings} />
    ));
  }

  return (
    <>
      <PageHeader
        title="Payments"
        description="Money taken and refunded for bookings. Record payments on the booking page."
      />

      <TableCard
        toolbar={
          <>
            <FilterSelect
              label="Filter by kind"
              value={filters.kind}
              options={PAYMENT_KIND_FILTER_OPTIONS}
              onChange={(value) => dispatch(setPaymentsKindFilter(value))}
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={PAYMENT_STATUS_FILTER_OPTIONS}
              onChange={(value) => dispatch(setPaymentsStatusFilter(value))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Booking</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Kind</TableHead>
              <TableHead>Method</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Reference</TableHead>
              <ArrowColumnHead />
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setPaymentsPage(page))}
        />
      </TableCard>
    </>
  );
}

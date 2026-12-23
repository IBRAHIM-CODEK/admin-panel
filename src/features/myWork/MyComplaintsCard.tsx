// ---------------------------------------------------------------------
// Home page card: the open complaints assigned to the signed-in admin,
// oldest first, so they know what to work on. "View all" opens the
// complaints page filtered to "Assigned to me".
// Only shown to admins who can resolve complaints.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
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
import { ArrowColumnHead, LinkRow } from "@/components/shared/LinkRow";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { fetchMyOpenComplaints } from "@/services/complaintsService";
import type { ComplaintRow } from "@/services/complaintsService";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setComplaintsAssignedFilter } from "@/store/slices/complaintsSlice";

// How many complaints the card lists.
const CARD_ROW_LIMIT = 5;
const COLUMN_COUNT = 5;

export function MyComplaintsCard() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const admin = useAppSelector((state) => state.auth.admin);
  // Reload when the number in the sidebar changes (e.g. a new assignment).
  const openComplaintCount = useAppSelector((state) => state.myWork.openComplaintCount);

  const [complaints, setComplaints] = useState<ComplaintRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (admin === null) {
      return;
    }
    const myAdminId = admin.id;
    // Set to true if the page closes before loading finishes.
    let cancelled = false;

    async function loadMyComplaints() {
      try {
        const result = await fetchMyOpenComplaints(myAdminId, CARD_ROW_LIMIT);
        if (!cancelled) {
          setComplaints(result.rows);
          setTotal(result.total);
        }
      } catch (error) {
        if (!cancelled) {
          toast.error(getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadMyComplaints();

    return () => {
      cancelled = true;
    };
  }, [admin, openComplaintCount]);

  async function handleViewAll() {
    dispatch(setComplaintsAssignedFilter("me"));
    await navigate({ to: "/Cars/Complaints" });
  }

  let title = "Your open complaints";
  if (total > 0) {
    title = `Your open complaints (${total})`;
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loading) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (complaints.length === 0) {
    tableBody = (
      <TableMessageRow columns={COLUMN_COUNT} message="Nothing assigned to you right now." />
    );
  } else {
    tableBody = complaints.map((complaint) => (
      <LinkRow key={complaint.id} href={`/Complaints/${complaint.id}`}>
        <TableCell className="max-w-56 truncate font-medium">
          <Link
            to="/Complaints/$complaintId"
            params={{ complaintId: complaint.id }}
            className="group-hover/row:underline"
          >
            {complaint.title}
          </Link>
        </TableCell>
        <TableCell>
          <StatusBadge value={complaint.priority} />
        </TableCell>
        <TableCell>
          <StatusBadge value={complaint.status} />
        </TableCell>
        <TableCell className="text-muted-foreground">{formatDate(complaint.created_at)}</TableCell>
      </LinkRow>
    ));
  }

  return (
    <InfoCard
      title={title}
      actions={
        total > CARD_ROW_LIMIT && (
          <Button variant="ghost" size="sm" onClick={() => void handleViewAll()}>
            View all
          </Button>
        )
      }
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Complaint</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Created</TableHead>
            <ArrowColumnHead />
          </TableRow>
        </TableHeader>
        <TableBody>{tableBody}</TableBody>
      </Table>
    </InfoCard>
  );
}

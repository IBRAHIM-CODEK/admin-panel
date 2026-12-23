// ---------------------------------------------------------------------
// Home dashboard card: the newest complaints that are still open.
// Click a row to open that complaint.
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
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
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { formatDate } from "@/lib/format";
import type { DashboardComplaint } from "@/services/dashboardService";

interface NewestComplaintsCardProps {
  complaints: DashboardComplaint[];
  loading: boolean;
}

// The plate of the car a complaint is about, e.g. "FLX-101".
function getComplaintCarPlate(complaint: DashboardComplaint): string {
  if (complaint.car !== null) {
    return complaint.car.plate_number;
  }
  return "—";
}

export function NewestComplaintsCard({ complaints, loading }: NewestComplaintsCardProps) {
  const showEmptyMessage = !loading && complaints.length === 0;

  return (
    <InfoCard title="Newest open complaints">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Complaint</TableHead>
            <TableHead>About</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Created</TableHead>
            <ArrowColumnHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {showEmptyMessage && (
            <TableMessageRow columns={5} message="No open complaints. Nice work." />
          )}
          {complaints.map((complaint) => (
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
              <TableCell>{getComplaintCarPlate(complaint)}</TableCell>
              <TableCell>
                <StatusBadge value={complaint.priority} />
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatDate(complaint.created_at)}
              </TableCell>
            </LinkRow>
          ))}
        </TableBody>
      </Table>
    </InfoCard>
  );
}

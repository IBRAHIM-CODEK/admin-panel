// ---------------------------------------------------------------------
// Home dashboard card: the pending verification requests that have
// waited the longest. Click a row to open that user.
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
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { formatDate, formatLabel } from "@/lib/format";
import type { DashboardVerification } from "@/services/dashboardService";

interface WaitingVerificationsCardProps {
  verifications: DashboardVerification[];
  loading: boolean;
}

// The name of the user who sent the request.
function getRequestUserName(request: DashboardVerification): string {
  if (request.user !== null) {
    return request.user.full_name;
  }
  return "Unknown user";
}

export function WaitingVerificationsCard({
  verifications,
  loading,
}: WaitingVerificationsCardProps) {
  const showEmptyMessage = !loading && verifications.length === 0;

  const reviewAllLink = (
    <Link to="/Verification" className="text-sm text-primary hover:underline">
      Review all
    </Link>
  );

  return (
    <InfoCard title="Waiting longest for verification" actions={reviewAllLink}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>User</TableHead>
            <TableHead>Document</TableHead>
            <TableHead>Sent</TableHead>
            <ArrowColumnHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {showEmptyMessage && <TableMessageRow columns={4} message="No requests waiting." />}
          {verifications.map((request) => (
            <LinkRow key={request.id} href={`/Users/${request.user_id}`}>
              <TableCell>
                <Link
                  to="/Users/$userId"
                  params={{ userId: request.user_id }}
                  className="font-medium group-hover/row:underline"
                >
                  {getRequestUserName(request)}
                </Link>
              </TableCell>
              <TableCell>{formatLabel(request.document_type)}</TableCell>
              <TableCell className="text-muted-foreground">
                {formatDate(request.created_at)}
              </TableCell>
            </LinkRow>
          ))}
        </TableBody>
      </Table>
    </InfoCard>
  );
}

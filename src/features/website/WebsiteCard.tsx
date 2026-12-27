// ---------------------------------------------------------------------
// The "Website" card on a customer's page: when they signed up on the
// website, when they were last seen there, and what they did lately.
// Loads its own data, so the rest of the page doesn't wait for it.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { InfoCard } from "@/components/shared/InfoCard";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { fetchActivityForUser, fetchWebsiteAccount } from "@/services/websiteService";
import { useHasPermission } from "@/store/hooks";
import type { CustomerActivity, WebsiteAccount } from "@/types/database";
import { activityKindLabel, signInMethodLabel } from "./websiteOptions";

interface WebsiteCardProps {
  userId: string;
  // The customer's status: shown so the admin sees what the website allows.
  status: string;
}

// What the customer's status means on the website.
function statusMeaning(status: string): string {
  if (status === "suspended") {
    return "On hold: they can sign in, look and cancel, but can't book, complain or ask.";
  }
  if (status === "banned") {
    return "Closed: the website shows them nothing but a closed-account page.";
  }
  return "Active: they can use everything on the website.";
}

export function WebsiteCard({ userId, status }: WebsiteCardProps) {
  const canReadBookings = useHasPermission("bookings.read");
  const [account, setAccount] = useState<WebsiteAccount | null>(null);
  const [activity, setActivity] = useState<CustomerActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [loadedAccount, loadedActivity] = await Promise.all([
          fetchWebsiteAccount(userId),
          fetchActivityForUser(userId),
        ]);
        if (cancelled) {
          return;
        }
        setAccount(loadedAccount);
        setActivity(loadedActivity);
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  let body;
  if (loading) {
    body = <Skeleton className="h-20 w-full" />;
  } else if (errorMessage !== "") {
    body = <p className="text-sm text-destructive">{errorMessage}</p>;
  } else if (account === null) {
    body = (
      <p className="text-sm text-muted-foreground">
        This customer hasn't signed up on the website. If they sign up there with the same email
        (and confirm it), their login is linked to this record.
      </p>
    );
  } else {
    body = (
      <>
        <DetailGrid>
          <DetailItem label="Signed up">{formatDateTime(account.signed_up_at)}</DetailItem>
          <DetailItem label="Last seen">{formatDateTime(account.last_seen_at)}</DetailItem>
          <DetailItem label="Signs in with">{signInMethodLabel(account.sign_in_method)}</DetailItem>
          <DetailItem label="On the website">{statusMeaning(status)}</DetailItem>
        </DetailGrid>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>What they did</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {activity.length === 0 && <TableMessageRow columns={2} message="Nothing yet." />}
            {activity.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="whitespace-nowrap">
                  {formatDateTime(item.created_at)}
                </TableCell>
                <TableCell>
                  <span className="font-medium">{activityKindLabel(item.kind)}</span>
                  <span className="block text-sm text-muted-foreground">
                    {item.summary}
                    {item.booking_id !== null && canReadBookings && (
                      <>
                        {" · "}
                        <Link
                          to="/Bookings/$bookingId"
                          params={{ bookingId: item.booking_id }}
                          className="text-primary hover:underline"
                        >
                          Open booking
                        </Link>
                      </>
                    )}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </>
    );
  }

  return <InfoCard title="Website">{body}</InfoCard>;
}

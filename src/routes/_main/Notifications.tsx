// ---------------------------------------------------------------------
// Notifications page: messages admins send to users or admins.
// New notifications start as drafts. Drafts can be edited, sent or
// deleted. Sent notifications are final.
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
import { SelectableRow } from "@/components/shared/SelectableRow";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { SearchInput } from "@/components/shared/SearchInput";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableCard } from "@/components/shared/TableCard";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableLoadingRows, TableMessageRow } from "@/components/shared/TableStateRows";
import { NotificationFormDialog } from "@/features/notifications/NotificationFormDialog";
import {
  AUDIENCE_FILTER_OPTIONS,
  NOTIFICATION_STATUS_FILTER_OPTIONS,
  describeAudience,
} from "@/features/notifications/notificationOptions";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import {
  loadNotifications,
  setNotificationsAudienceFilter,
  setNotificationsPage,
  setNotificationsSearch,
  setNotificationsStatusFilter,
} from "@/store/slices/notificationsSlice";
import { deleteNotification, sendNotification } from "@/services/notificationsService";
import type { NotificationRow } from "@/services/notificationsService";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Notifications")({
  beforeLoad: () => requirePermission("notifications.read"),
  component: NotificationsPage,
});

// Number of columns in the table (used by the loading / empty rows).
const COLUMN_COUNT = 5;

function NotificationsPage() {
  const dispatch = useAppDispatch();
  const { rows, total, loadStatus, errorMessage, filters } = useAppSelector(
    (state) => state.notifications,
  );
  const canEdit = useHasPermission("notifications.write");

  const [editingNotification, setEditingNotification] = useState<NotificationRow | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  // Load the table again whenever a filter or the page changes.
  useEffect(() => {
    void dispatch(loadNotifications(filters));
  }, [dispatch, filters]);

  function reloadTable() {
    void dispatch(loadNotifications(filters));
  }

  function openCreateForm() {
    setEditingNotification(null);
    setFormOpen(true);
  }

  function openEditForm(notification: NotificationRow) {
    setEditingNotification(notification);
    setFormOpen(true);
  }

  async function handleSend(notification: NotificationRow, note: string) {
    try {
      await sendNotification(notification.id, note);
      toast.success("Notification sent");
      reloadTable();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function handleDelete(notification: NotificationRow, reason: string) {
    try {
      await deleteNotification(notification.id, reason);
      toast.success("Draft moved to the Archive");
      reloadTable();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // The buttons at the end of each row. Only drafts can be changed.
  // Clicking the row itself opens the edit form.
  function renderActions(notification: NotificationRow) {
    if (!canEdit || notification.status !== "draft") {
      return null;
    }

    const audienceText = describeAudience(notification);
    const sendDescription =
      `"${notification.title}" will go to: ${audienceText}. ` +
      "Sent notifications cannot be edited or deleted.";

    return (
      <div className="flex justify-end gap-2">
        <ConfirmDialog
          triggerLabel="Send"
          title="Send this notification?"
          description={sendDescription}
          confirmLabel="Send now"
          onConfirm={(note) => handleSend(notification, note)}
        />
        <ConfirmDialog
          triggerLabel="Delete"
          title="Delete this draft?"
          description="The draft moves to the Archive. An admin with archive access can restore it from the Archive page."
          confirmLabel="Delete draft"
          destructive
          onConfirm={(reason) => handleDelete(notification, reason)}
        />
      </div>
    );
  }

  // Decide what goes in the table body.
  let tableBody;
  if (loadStatus === "loading" && rows.length === 0) {
    tableBody = <TableLoadingRows columns={COLUMN_COUNT} />;
  } else if (loadStatus === "failed") {
    tableBody = <TableMessageRow columns={COLUMN_COUNT} message={errorMessage} isError />;
  } else if (rows.length === 0) {
    tableBody = (
      <TableMessageRow columns={COLUMN_COUNT} message="No notifications match these filters." />
    );
  } else {
    tableBody = rows.map((notification) => {
      // Show when it was sent, or when the draft was made.
      let dateText = "Drafted " + formatDateTime(notification.created_at);
      if (notification.sent_at !== null) {
        dateText = "Sent " + formatDateTime(notification.sent_at);
      }

      const cells = (
        <>
          <TableCell className="max-w-80 whitespace-normal">
            <div className="flex flex-col gap-0.5">
              <span className="font-medium">{notification.title}</span>
              <span className="line-clamp-1 text-xs text-muted-foreground">
                {notification.body}
              </span>
            </div>
          </TableCell>
          <TableCell className="max-w-56 whitespace-normal">
            {describeAudience(notification)}
          </TableCell>
          <TableCell>
            <StatusBadge value={notification.status} />
          </TableCell>
          <TableCell className="text-muted-foreground">{dateText}</TableCell>
          <TableCell className="text-right">{renderActions(notification)}</TableCell>
        </>
      );

      // Drafts can be clicked to edit them. Sent notifications can't change.
      const canOpen = canEdit && notification.status === "draft";
      if (canOpen) {
        return (
          <SelectableRow key={notification.id} onClick={() => openEditForm(notification)}>
            {cells}
          </SelectableRow>
        );
      }
      return <TableRow key={notification.id}>{cells}</TableRow>;
    });
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Messages for users and admins. Save a draft, then send it when it is ready."
        actions={
          canEdit && (
            <Button onClick={openCreateForm}>
              <PlusIcon data-icon="inline-start" />
              New notification
            </Button>
          )
        }
      />

      <TableCard
        toolbar={
          <>
            <SearchInput
              value={filters.search}
              placeholder="Search title"
              onSearch={(text) => dispatch(setNotificationsSearch(text))}
            />
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              options={NOTIFICATION_STATUS_FILTER_OPTIONS}
              onChange={(value) => dispatch(setNotificationsStatusFilter(value))}
            />
            <FilterSelect
              label="Filter by audience"
              value={filters.audience}
              options={AUDIENCE_FILTER_OPTIONS}
              onChange={(value) => dispatch(setNotificationsAudienceFilter(value))}
            />
          </>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Notification</TableHead>
              <TableHead>Audience</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{tableBody}</TableBody>
        </Table>

        <TablePagination
          page={filters.page}
          total={total}
          onPageChange={(page) => dispatch(setNotificationsPage(page))}
        />
      </TableCard>

      <NotificationFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        notification={editingNotification}
        onSaved={reloadTable}
      />
    </>
  );
}

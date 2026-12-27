// ---------------------------------------------------------------------
// The bell in the top bar: the signed-in admin's own messages, such as
// "Complaint assigned to you" or "FLX-104: registration expires soon".
// A number shows how many are unread.
// Clicking a message marks it read and opens what it is about.
// The messages come from the myWork slice (see useRefreshMyWork.ts).
// ---------------------------------------------------------------------
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { BellIcon } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/services/adminNotificationsService";
import { useAppSelector } from "@/store/hooks";
import type { AdminNotification } from "@/types/database";
import { useReloadMyWork } from "./useRefreshMyWork";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// Above this the badge shows "9+".
const MAX_BADGE_NUMBER = 9;

function getBadgeText(unreadCount: number): string {
  if (unreadCount > MAX_BADGE_NUMBER) {
    return `${MAX_BADGE_NUMBER}+`;
  }
  return String(unreadCount);
}

export function NotificationBell() {
  const navigate = useNavigate();
  const reloadMyWork = useReloadMyWork();
  const notifications = useAppSelector((state) => state.myWork.notifications);
  const unreadCount = useAppSelector((state) => state.myWork.unreadCount);
  const [open, setOpen] = useState(false);

  async function handleOpenMessage(notification: AdminNotification) {
    setOpen(false);
    try {
      if (notification.read_at === null) {
        await markNotificationRead(notification.id);
        reloadMyWork();
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
    if (notification.booking_id !== null) {
      await navigate({
        to: "/Bookings/$bookingId",
        params: { bookingId: notification.booking_id },
      });
    } else if (notification.query_id !== null) {
      await navigate({ to: "/Cars/Queries" });
    } else if (notification.complaint_id !== null) {
      await navigate({
        to: "/Complaints/$complaintId",
        params: { complaintId: notification.complaint_id },
      });
    } else if (notification.car_id !== null) {
      await navigate({ to: "/Cars/$carId", params: { carId: notification.car_id } });
    } else if (notification.user_id !== null) {
      await navigate({ to: "/Users/$userId", params: { userId: notification.user_id } });
    } else if (notification.staff_id !== null) {
      await navigate({ to: "/Staff/$staffId", params: { staffId: notification.staff_id } });
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsRead();
      reloadMyWork();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let label = "Messages";
  if (unreadCount > 0) {
    label = `Messages, ${unreadCount} unread`;
  }

  // The list inside the pop-up.
  let messageList = <p className="py-6 text-center text-muted-foreground">No messages yet.</p>;
  if (notifications.length > 0) {
    messageList = (
      <ul className="-mx-2 flex max-h-96 flex-col overflow-y-auto">
        {notifications.map((notification) => (
          <li key={notification.id}>
            <button
              type="button"
              onClick={() => void handleOpenMessage(notification)}
              className="flex w-full cursor-pointer gap-3 rounded-2xl px-2 py-2.5 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
            >
              {/* Dot = unread */}
              <span
                aria-hidden="true"
                className={cn(
                  "mt-1.5 size-2 shrink-0 rounded-full",
                  notification.read_at === null && "bg-primary",
                )}
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className={cn(notification.read_at === null && "font-medium")}>
                  {notification.title}
                  {notification.read_at === null && <span className="sr-only"> (unread)</span>}
                </span>
                <span className="text-muted-foreground">{notification.body}</span>
                <span className="text-xs text-muted-foreground">
                  {formatDateTime(notification.created_at)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              aria-label={label}
              className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative")}
            />
          }
        >
          <BellIcon />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-semibold text-primary-foreground tabular-nums"
            >
              {getBadgeText(unreadCount)}
            </span>
          )}
        </TooltipTrigger>
        <TooltipContent side="left">Your messages</TooltipContent>
      </Tooltip>

      <PopoverContent align="end" className="w-80 gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-medium">Messages</h2>
          {unreadCount > 0 && (
            <Button variant="ghost" size="xs" onClick={() => void handleMarkAllRead()}>
              Mark all read
            </Button>
          )}
        </div>
        {messageList}
      </PopoverContent>
    </Popover>
  );
}

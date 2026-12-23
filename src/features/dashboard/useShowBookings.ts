// ---------------------------------------------------------------------
// For dashboard links that open the Bookings page already filtered.
// The Bookings filters live in Redux, so we set them just before the
// link opens the page:
//
//   const showBookings = useShowBookings();
//   <Link to="/Bookings" onClick={() => showBookings("overdue", "all")}>
// ---------------------------------------------------------------------
import { useAppDispatch } from "@/store/hooks";
import {
  setBookingsSearch,
  setBookingsStatusFilter,
  setBookingsTimingFilter,
} from "@/store/slices/bookingsSlice";

export function useShowBookings() {
  const dispatch = useAppDispatch();

  // timing: "all", "pickup_today", "return_today" or "overdue"
  // status: "all" or one booking status, e.g. "active"
  function showBookings(timing: string, status: string) {
    // Clear the search box so an old search can't hide these bookings.
    dispatch(setBookingsSearch(""));
    dispatch(setBookingsStatusFilter(status));
    dispatch(setBookingsTimingFilter(timing));
  }

  return showBookings;
}

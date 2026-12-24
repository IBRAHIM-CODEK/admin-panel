// ---------------------------------------------------------------------
// Loads the admins the complaint pages need to name ("Assigned to",
// who wrote a note) once, when the page opens.
//
//   const { staff, getStaffName } = useComplaintStaff();
//   getStaffName(complaint.assigned_admin_id)  // "Sam Lee", or "Nobody"
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getAdminDisplayName } from "@/features/admins/adminText";
import { getErrorMessage } from "@/lib/errors";
import { fetchComplaintStaff } from "@/services/complaintsService";
import type { ComplaintStaff } from "@/types/database";

// Shown when an admin id isn't in the list (a deleted admin).
const UNKNOWN_ADMIN = "A former admin";

export function useComplaintStaff() {
  const [staff, setStaff] = useState<ComplaintStaff[]>([]);

  useEffect(() => {
    // Set to true if the page closes before loading finishes.
    let cancelled = false;

    async function loadStaff() {
      try {
        const loadedStaff = await fetchComplaintStaff();
        if (!cancelled) {
          setStaff(loadedStaff);
        }
      } catch (error) {
        if (!cancelled) {
          toast.error(getErrorMessage(error));
        }
      }
    }

    void loadStaff();

    return () => {
      cancelled = true;
    };
  }, []);

  // The name to show for an admin id. null = nobody.
  function getStaffName(adminId: string | null): string {
    if (adminId === null) {
      return "Nobody";
    }
    const member = staff.find((person) => person.id === adminId);
    if (member === undefined) {
      // Still loading, or a deleted admin.
      if (staff.length === 0) {
        return "…";
      }
      return UNKNOWN_ADMIN;
    }
    return getAdminDisplayName(member);
  }

  return { staff, getStaffName };
}

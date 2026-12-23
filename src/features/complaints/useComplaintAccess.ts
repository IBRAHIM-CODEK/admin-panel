// ---------------------------------------------------------------------
// What the signed-in admin may do with ONE complaint. The database
// checks the same rules (supabase/migrations/..._complaint_handling.sql);
// this only decides which forms and buttons to show.
//
//   canEditDetails  complaints.write    change the priority, delete
//   canAssign       complaints.assign   choose who handles it
//   canWork         complaints.resolve AND it is assigned to them
//                   (or they are the super admin): change the status and
//                   resolution note, contact the customer
//   canAddNote      any of the above
// ---------------------------------------------------------------------
import { useAppSelector, useHasPermission, useIsSuperAdmin } from "@/store/hooks";
import type { Complaint } from "@/types/database";

export interface ComplaintAccess {
  canEditDetails: boolean;
  canAssign: boolean;
  canWork: boolean;
  canAddNote: boolean;
  // True when the complaint is assigned to the signed-in admin.
  isMine: boolean;
}

export function useComplaintAccess(complaint: Complaint): ComplaintAccess {
  const admin = useAppSelector((state) => state.auth.admin);
  const isSuperAdmin = useIsSuperAdmin();
  const canEditDetails = useHasPermission("complaints.write");
  const canAssign = useHasPermission("complaints.assign");
  const canResolve = useHasPermission("complaints.resolve");

  let isMine = false;
  if (admin !== null && complaint.assigned_admin_id === admin.id) {
    isMine = true;
  }

  let canWork = false;
  if (isSuperAdmin) {
    canWork = true;
  } else if (canResolve && isMine) {
    canWork = true;
  }

  let canAddNote = false;
  if (canEditDetails || canAssign || canWork) {
    canAddNote = true;
  }

  return { canEditDetails, canAssign, canWork, canAddNote, isMine };
}

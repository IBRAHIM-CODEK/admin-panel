// ---------------------------------------------------------------------
// The left-hand navigation. One flat list of links under small section
// labels. To add a page, add an item to NAV_SECTIONS below.
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import type { LinkProps } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Building2,
  CalendarRange,
  Car,
  CircleQuestionMark,
  HardHat,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPinned,
  MessageSquareWarning,
  Receipt,
  Siren,
  Tags,
  ScrollText,
  ShieldCheck,
  Timer,
  UserCog,
  Wrench,
  Users,
  FileSpreadsheet,
  Archive,
  ChartLine,
  Globe,
} from "lucide-react";
import { toast } from "sonner";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuBadge,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import type { PermissionKey } from "@/config/permissions";
import { useAppDispatch, useAppSelector, useIsSuperAdmin } from "@/store/hooks";
import { clearSession } from "@/store/slices/authSlice";
import { formatDateTime, formatLabel } from "@/lib/format";
import { getAdminDisplayName } from "@/features/admins/adminText";
import { supabase } from "@/lib/supabaseClient";
import type { MyTemporaryAccess } from "@/services/adminProfileService";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";

interface NavItem {
  title: string;
  tooltip: string;
  to: LinkProps["to"];
  icon: LucideIcon;
  // Only show the link to admins with this permission
  // (keys are listed in src/config/permissions.ts).
  permission?: PermissionKey;
  // True for links only the super admin should see.
  superAdminOnly?: boolean;
  // True to show how many open complaints are assigned to the admin.
  showsMyOpenComplaints?: boolean;
}

interface NavSection {
  // Small grey label above the links. Empty string = no label.
  label: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    label: "Dashboard",
    items: [
      { title: "Home", tooltip: "Overview dashboard", to: "/Home", icon: LayoutDashboard },
      {
        title: "Reports",
        tooltip: "Reports",
        to: "/Reports",
        icon: FileSpreadsheet,
        permission: "reports.read",
      },
      {
        title: "Analytics",
        tooltip: "Analytics",
        to: "/Analytics",
        icon: ChartLine,
        permission: "reports.read",
      },
    ],
  },
  {
    label: "Users",
    items: [
      {
        title: "All users",
        tooltip: "View and manage accounts",
        to: "/Users",
        icon: Users,
        permission: "users.read",
      },
      {
        title: "Verification",
        tooltip: "Review identity checks",
        to: "/Verification",
        icon: ShieldCheck,
        permission: "verification.read",
      },
      {
        title: "Website activity",
        tooltip: "What customers do on the website",
        to: "/WebsiteActivity",
        icon: Globe,
        permission: "users.read",
      },
    ],
  },
  {
    label: "Rentals",
    items: [
      {
        title: "Bookings",
        tooltip: "Rentals, pickups and returns",
        to: "/Bookings",
        icon: CalendarRange,
        permission: "bookings.read",
      },
      {
        title: "Payments",
        tooltip: "Payments and refunds",
        to: "/Payments",
        icon: Receipt,
        permission: "payments.read",
      },
      {
        title: "Fines",
        tooltip: "Traffic fines and tolls, matched to rentals",
        to: "/Fines",
        icon: Siren,
        permission: "fines.read",
      },
      {
        title: "Pricing",
        tooltip: "Pricing rules, rental fees and the agreement",
        to: "/Pricing",
        icon: Tags,
        permission: "pricing.manage",
      },
      {
        title: "Branches",
        tooltip: "Pickup and return places",
        to: "/Branches",
        icon: Building2,
        permission: "branches.read",
      },
      {
        title: "Staff",
        tooltip: "Drivers, mechanics, cleaners and desk staff at the branches",
        to: "/Staff",
        icon: HardHat,
        permission: "staff.read",
      },
    ],
  },
  {
    label: "Cars",
    items: [
      {
        title: "All cars",
        tooltip: "View and manage vehicles",
        to: "/Cars",
        icon: Car,
        permission: "cars.read",
      },
      {
        title: "Maintenance",
        tooltip: "Services, repairs and inspections",
        to: "/Maintenance",
        icon: Wrench,
        permission: "maintenance.read",
      },
      {
        title: "Locations",
        tooltip: "See where cars are",
        to: "/Cars/Locations",
        icon: MapPinned,
        permission: "locations.read",
      },
      {
        title: "Complaints",
        tooltip: "Review car complaints",
        to: "/Cars/Complaints",
        icon: MessageSquareWarning,
        permission: "complaints.read",
        showsMyOpenComplaints: true,
      },
      {
        title: "Queries",
        tooltip: "Answer open questions",
        to: "/Cars/Queries",
        icon: CircleQuestionMark,
        permission: "queries.read",
      },
    ],
  },
  {
    label: "Admins",
    items: [
      {
        title: "All admins",
        tooltip: "Manage admin accounts",
        to: "/Admins",
        icon: UserCog,
        permission: "admins.read",
      },
      {
        title: "Roles",
        tooltip: "Roles and what they allow",
        to: "/Roles",
        icon: KeyRound,
        permission: "roles.manage",
      },
      {
        title: "Temporary access",
        tooltip: "Give an admin extra access for a while",
        to: "/TemporaryAccess",
        icon: Timer,
        superAdminOnly: true,
      },
      {
        title: "Logs",
        tooltip: "Review system activity",
        to: "/Logs",
        icon: ScrollText,
        permission: "logs.read",
      },
      {
        title: "Archive",
        tooltip: "Deleted records: see them and restore them",
        to: "/Archive",
        icon: Archive,
        permission: "archive.manage",
      },
      {
        title: "Notifications",
        tooltip: "Send alerts and updates",
        to: "/Notifications",
        icon: Bell,
        permission: "notifications.read",
      },
    ],
  },
];

// The last moment any of the admin's temporary access is still running.
function getLatestEnd(temporaryAccess: MyTemporaryAccess[]): string {
  let latest = temporaryAccess[0].endsAt;
  for (const access of temporaryAccess) {
    if (dayjs(access.endsAt).isAfter(dayjs(latest))) {
      latest = access.endsAt;
    }
  }
  return latest;
}

// Find which nav link should be highlighted for the current URL.
// We pick the longest link the URL starts with, so "/Cars/123" highlights
// "All cars" but "/Cars/Locations" highlights "Locations".
function findActiveLink(pathname: string): string {
  let bestMatch = "";
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      const link = String(item.to);
      const isExact = pathname === link;
      const isInside = pathname.startsWith(link + "/");
      if ((isExact || isInside) && link.length > bestMatch.length) {
        bestMatch = link;
      }
    }
  }
  return bestMatch;
}

export function AppSidebar() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const admin = useAppSelector((state) => state.auth.admin);
  const roleName = useAppSelector((state) => state.auth.roleName);
  const isSuperAdmin = useIsSuperAdmin();
  const temporaryAccess = useAppSelector((state) => state.auth.temporaryAccess);
  const permissions = useAppSelector((state) => state.auth.permissions);
  const myOpenComplaintCount = useAppSelector((state) => state.myWork.openComplaintCount);
  const { isMobile, setOpenMobile } = useSidebar();

  const activeLink = findActiveLink(pathname);

  // On a phone-sized screen the sidebar slides over the page. Close it
  // after a link is clicked, so the new page is visible straight away.
  function handleLinkClick() {
    if (isMobile) {
      setOpenMobile(false);
    }
  }

  // Should this admin see this link?
  function canSeeLink(item: NavItem): boolean {
    if (item.superAdminOnly === true && !isSuperAdmin) {
      return false;
    }
    if (item.permission !== undefined && !permissions.includes(item.permission)) {
      return false;
    }
    return true;
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      toast.error("Couldn't sign out. Please try again.");
      return;
    }
    dispatch(clearSession());
    await navigate({ to: "/", replace: true });
  }

  return (
    <Sidebar variant="floating" collapsible="icon" className="group-data-[side=left]:border-r-0">
      {/* The brand. When the sidebar is collapsed to icons only the "F" mark
          shows, lined up with the icons below it. */}
      <SidebarHeader className="py-3">
        {/* The brand: links to Home. The logo stays 32px (the same size as the
            menu icons) whether the sidebar is open or collapsed, so nothing
            moves when it collapses; only the "Flux" name hides. */}
        <Tooltip>
          <TooltipTrigger
            render={
              <Link
                to="/Home"
                onClick={handleLinkClick}
                className="flex h-8 items-center gap-2 rounded-lg px-1 outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[collapsible=icon]:px-0"
              />
            }
          >
            <img src="/favicon.png" alt="" className="size-8 shrink-0" />
            <span className="truncate text-base font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
              Flux
            </span>
          </TooltipTrigger>
          <TooltipContent side="right">Go to Home</TooltipContent>
        </Tooltip>
      </SidebarHeader>

      <SidebarContent className="group-data-[collapsible=icon]:overflow-auto">
        {NAV_SECTIONS.map((section) => {
          const visibleItems = section.items.filter(canSeeLink);
          // Skip a section when none of its links are visible.
          if (visibleItems.length === 0) {
            return null;
          }
          return (
            <SidebarGroup key={section.label}>
              {section.label !== "" && <SidebarGroupLabel>{section.label}</SidebarGroupLabel>}
              <SidebarGroupContent>
                <SidebarMenu>
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <SidebarMenuItem key={String(item.to)}>
                        <SidebarMenuButton
                          tooltip={item.tooltip}
                          isActive={activeLink === String(item.to)}
                          render={<Link to={item.to} onClick={handleLinkClick} />}
                        >
                          <Icon data-icon="inline-start" />
                          {item.title}
                        </SidebarMenuButton>
                        {item.showsMyOpenComplaints && myOpenComplaintCount > 0 && (
                          <SidebarMenuBadge
                            title="Open complaints assigned to you"
                            className="bg-primary text-primary-foreground peer-data-active/menu-button:text-primary-foreground peer-hover/menu-button:text-primary-foreground"
                          >
                            {myOpenComplaintCount}
                            <span className="sr-only"> assigned to you</span>
                          </SidebarMenuBadge>
                        )}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>

      <SidebarFooter>
        {admin && (
          <div className="flex flex-col px-2 text-xs group-data-[collapsible=icon]:hidden">
            <span className="truncate font-medium">{getAdminDisplayName(admin)}</span>
            <span className="text-muted-foreground">{formatLabel(roleName)}</span>
            {temporaryAccess.length > 0 && (
              <span className="text-amber-700 dark:text-amber-300">
                Temporary access until {formatDateTime(getLatestEnd(temporaryAccess))}
              </span>
            )}
          </div>
        )}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Log out of your account" onClick={handleLogout}>
              <LogOut />
              <span>Log out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

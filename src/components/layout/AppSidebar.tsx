// ---------------------------------------------------------------------
// The left-hand navigation. One flat list of links under small section
// labels. To add a page, add an item to NAV_SECTIONS below.
// ---------------------------------------------------------------------
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import type { LinkProps } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Car,
  CircleQuestionMark,
  IdCard,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPinned,
  MessageCircleWarning,
  MessageSquareWarning,
  Navigation,
  ScrollText,
  ShieldCheck,
  UserCog,
  Users,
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
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAppDispatch, useAppSelector, useIsSuperAdmin } from "@/Redux/hooks";
import { clearSession } from "@/Redux/slices/authSlice";
import { formatLabel } from "@/lib/format";
import { supabase } from "@/utils/supabase";

interface NavItem {
  title: string;
  tooltip: string;
  to: LinkProps["to"];
  icon: LucideIcon;
  // True for links only the super admin should see.
  superAdminOnly?: boolean;
}

interface NavSection {
  // Small grey label above the links. Empty string = no label.
  label: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    label: "",
    items: [{ title: "Home", tooltip: "Overview dashboard", to: "/Home", icon: LayoutDashboard }],
  },
  {
    label: "Users",
    items: [
      { title: "All users", tooltip: "View and manage accounts", to: "/Users", icon: Users },
      {
        title: "Verification",
        tooltip: "Review identity checks",
        to: "/Verification",
        icon: ShieldCheck,
      },
    ],
  },
  {
    label: "Cars",
    items: [
      { title: "All cars", tooltip: "View and manage vehicles", to: "/Cars", icon: Car },
      {
        title: "Locations",
        tooltip: "See where cars are",
        to: "/Cars/Locations",
        icon: MapPinned,
      },
      {
        title: "Complaints",
        tooltip: "Review car complaints",
        to: "/Cars/Complaints",
        icon: MessageSquareWarning,
      },
      {
        title: "Queries",
        tooltip: "Answer open questions",
        to: "/Cars/Queries",
        icon: CircleQuestionMark,
      },
    ],
  },
  {
    label: "Drivers",
    items: [
      { title: "All drivers", tooltip: "View and manage drivers", to: "/Drivers", icon: IdCard },
      {
        title: "Locations",
        tooltip: "See where drivers are",
        to: "/Drivers/Locations",
        icon: Navigation,
      },
      {
        title: "Complaints",
        tooltip: "Review driver complaints",
        to: "/Drivers/Complaints",
        icon: MessageCircleWarning,
      },
    ],
  },
  {
    label: "Admins",
    items: [
      { title: "All admins", tooltip: "Manage admin accounts", to: "/Admins", icon: UserCog },
      {
        title: "Access control",
        tooltip: "Roles and permissions",
        to: "/AccessControl",
        icon: KeyRound,
        superAdminOnly: true,
      },
      { title: "Logs", tooltip: "Review system activity", to: "/Logs", icon: ScrollText },
      {
        title: "Notifications",
        tooltip: "Send alerts and updates",
        to: "/Notifications",
        icon: Bell,
      },
    ],
  },
];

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
  const { isMobile, setOpenMobile } = useSidebar();

  const activeLink = findActiveLink(pathname);

  // On a phone-sized screen the sidebar slides over the page. Close it
  // after a link is clicked, so the new page is visible straight away.
  function handleLinkClick() {
    if (isMobile) {
      setOpenMobile(false);
    }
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
      <SidebarHeader className="px-4 py-4 text-base font-semibold tracking-tight">
        Flux
      </SidebarHeader>

      <SidebarContent className="group-data-[collapsible=icon]:overflow-auto">
        {NAV_SECTIONS.map((section) => (
          <SidebarGroup key={section.label}>
            {section.label !== "" && <SidebarGroupLabel>{section.label}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => {
                  // Hide super-admin-only links from everyone else.
                  if (item.superAdminOnly && !isSuperAdmin) {
                    return null;
                  }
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
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        {admin && (
          <div className="flex flex-col px-2 text-xs group-data-[collapsible=icon]:hidden">
            <span className="truncate font-medium">{admin.full_name || admin.email}</span>
            <span className="text-muted-foreground">{formatLabel(roleName)}</span>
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

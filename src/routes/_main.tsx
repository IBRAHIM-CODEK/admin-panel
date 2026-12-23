import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { createFileRoute, Link, Outlet, useLocation } from "@tanstack/react-router";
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

export const Route = createFileRoute("/_main")({
  component: RouteComponent,
});

function RouteComponent() {
  const pathname = useLocation({ select: (location) => location.pathname });

  return (
    <SidebarProvider>
      <Sidebar variant="floating" collapsible="icon" className="group-data-[side=left]:border-r-0">
        <SidebarHeader>Flux</SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="Home: overview dashboard"
                    isActive={pathname === "/Home"}
                    render={<Link to="/Home" />}
                  >
                    <LayoutDashboard data-icon="inline-start" />
                    Home
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup>
            <SidebarGroupLabel>Users</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="All users: view and manage accounts"
                    isActive={pathname === "/users"}
                    render={<Link to="/Users" />}
                  >
                    <Users data-icon="inline-start" />
                    All users
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Verification: review identity checks">
                    <ShieldCheck data-icon="inline-start" />
                    Verification
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup>
            <SidebarGroupLabel>Cars</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="All cars: view and manage vehicles"
                    isActive={pathname === "/users"}
                    render={<Link to="/Users" />}
                  >
                    <Car data-icon="inline-start" />
                    All Cars
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Car locations: see where vehicles are">
                    <MapPinned data-icon="inline-start" />
                    Locations
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Car complaints: review and resolve">
                    <MessageSquareWarning data-icon="inline-start" />
                    Complaints
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Car queries: answer open questions">
                    <CircleQuestionMark data-icon="inline-start" />
                    Queries
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup>
            <SidebarGroupLabel>Drivers</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="All drivers: view and manage drivers"
                    isActive={pathname === "/users"}
                    render={<Link to="/Users" />}
                  >
                    <IdCard data-icon="inline-start" />
                    All Drivers
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Driver locations: see where drivers are">
                    <Navigation data-icon="inline-start" />
                    Locations
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Driver complaints: review and resolve">
                    <MessageCircleWarning data-icon="inline-start" />
                    Complaints
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup>
            <SidebarGroupLabel>Admins</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="All admins: view and manage admin accounts"
                    isActive={pathname === "/users"}
                    render={<Link to="/Users" />}
                  >
                    <UserCog data-icon="inline-start" />
                    All Admins
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Access control: manage roles and permissions">
                    <KeyRound data-icon="inline-start" />
                    Access Control
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Logs: review system activity">
                    <ScrollText data-icon="inline-start" />
                    Logs
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Notifications: view alerts and updates">
                    <Bell data-icon="inline-start" />
                    Notifications
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Log out of your account">
                <LogOut />
                <span>Logout</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <SidebarTrigger />
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
}

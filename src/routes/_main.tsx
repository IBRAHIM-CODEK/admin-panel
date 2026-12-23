import { Button } from "@/components/ui/button";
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
import { supabase } from "@/utils/supabase";
import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useLocation,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import {
  ArrowLeft,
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

export const Route = createFileRoute("/_main")({
  component: RouteComponent,
  beforeLoad: async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) throw redirect({ to: "/Login" });
  },
});

console.log("Landed on: ", window.location.href);

function RouteComponent() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const navigate = useNavigate();
  const router = useRouter();

  return (
    <SidebarProvider>
      <Sidebar variant="floating" collapsible="icon" className="group-data-[side=left]:border-r-0">
        <SidebarHeader>Flux</SidebarHeader>
        <SidebarContent className="group-data-[collapsible=icon]:overflow-auto">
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
              <SidebarMenuButton
                tooltip="Log out of your account"
                onClick={async () => {
                  const { error } = await supabase.auth.signOut({ scope: "local" });
                  if (error) {
                    toast.error("Couldn't Signout!");
                    return;
                  }
                  await navigate({ to: "/", replace: true });
                }}
              >
                <LogOut />
                <span>Logout</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <SidebarTrigger />
        {pathname !== "/Home" && (
          <Button className="mt-2 w-fit" variant="ghost" onClick={() => router.history.back()}>
            <ArrowLeft data-icon="inline-start" />
            Back
          </Button>
        )}
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
}

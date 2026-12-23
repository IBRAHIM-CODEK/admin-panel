import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { createFileRoute, Link, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_main")({
  component: RouteComponent,
});

const links = [
  { label: "Home", path: "/Home" },
  { label: "Users", path: "/Users" },
];

function RouteComponent() {
  return (
    <SidebarProvider>
      <Sidebar className="group-data-[side=left]:border-r-0">
        <SidebarHeader>Navigation</SidebarHeader>
        <SidebarContent className="p-2">
          <SidebarMenu>
            {links.map((link) => (
              <SidebarMenuItem key={link.path}>
                <SidebarMenuButton render={<Link to={link.path} />}>{link.label}</SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>
      <main>
        <Outlet />
      </main>
    </SidebarProvider>
  );
}

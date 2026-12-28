// ---------------------------------------------------------------------
// Layout for the signed-out pages (Login, ForgotPassword, NewPassword,
// Access pending): the page is
// centred in the window, with no sidebar.
// ---------------------------------------------------------------------
import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_registration")({
  component: RegistrationLayout,
});

function RegistrationLayout() {
  return (
    <div className="w-screen h-screen flex items-center justify-center">
      <Outlet />
    </div>
  );
}

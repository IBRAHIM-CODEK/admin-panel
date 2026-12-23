import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { Toaster } from "sonner";
import { routeTree } from "./routeTree.gen";
import "./index.css";
import { TooltipProvider } from "./components/ui/tooltip";
import { store } from "./Redux/store";
import { clearSession, setSession } from "./Redux/slices/authSlice";
import { supabase } from "./utils/supabase";

const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// Keep the Redux session in step with Supabase (sign in, sign out,
// token refresh, or a sign out in another browser tab).
supabase.auth.onAuthStateChange((_event, session) => {
  if (session === null) {
    store.dispatch(clearSession());
  } else {
    store.dispatch(setSession(session));
  }
});

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("The #root element is missing from index.html");
}

createRoot(rootElement).render(
  <StrictMode>
    <Provider store={store}>
      <Toaster position="top-right" />
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>
    </Provider>
  </StrictMode>,
);

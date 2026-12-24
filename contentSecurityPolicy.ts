// =====================================================================
// Security fix P-4 (see docs/security-review.md): a Content Security
// Policy for the built app. It tells the browser which places the page
// may load scripts, styles, images and data from, so that if a bug ever
// let someone put script into the page, it couldn't load more code or
// send the login token anywhere except our own Supabase project.
//
// It is added to index.html by `vp build` only: the dev server needs an
// inline script for hot reload, which this policy (rightly) blocks.
//
// Note: a policy in a <meta> tag can't stop other sites from showing the
// panel in a frame (clickjacking). Set this HTTP header on the host too:
//   Content-Security-Policy: frame-ancestors 'none'
// =====================================================================
import type { Plugin } from "vite-plus";

// The policy for a given Supabase project address.
export function buildContentSecurityPolicy(supabaseUrl: string): string {
  // Supabase's realtime connection uses ws(s):// on the same host.
  const supabaseSocketUrl = supabaseUrl.replace(/^http/, "ws");

  const rules = [
    "default-src 'self'",
    // Our own built files only: no inline scripts, no eval.
    "script-src 'self'",
    // The UI libraries set style="" attributes, which need 'unsafe-inline'.
    "style-src 'self' 'unsafe-inline'",
    // Car photos can be on any https site; data: and blob: for previews.
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    // Data comes only from our Supabase project.
    `connect-src 'self' ${supabaseUrl} ${supabaseSocketUrl}`,
    // The map on the car and location pages.
    "frame-src https://www.openstreetmap.org",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ];
  return rules.join("; ");
}

// Vite plugin that puts the policy at the top of index.html when building.
export function contentSecurityPolicy(): Plugin {
  let supabaseUrl = "";
  return {
    name: "flux-content-security-policy",
    apply: "build",
    configResolved(config) {
      supabaseUrl = config.env.VITE_SUPABASE_URL ?? "";
    },
    transformIndexHtml() {
      if (supabaseUrl === "") {
        throw new Error("VITE_SUPABASE_URL is not set, so the security policy can't be built.");
      }
      return [
        {
          tag: "meta",
          attrs: {
            "http-equiv": "Content-Security-Policy",
            content: buildContentSecurityPolicy(supabaseUrl),
          },
          injectTo: "head-prepend",
        },
      ];
    },
  };
}

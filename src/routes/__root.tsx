import { createRootRoute, HeadContent, Outlet, Scripts, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { PwaRegister } from "@/components/pwa";
import { PtVoiceNotice } from "@/components/pt-voice-notice";
import { OfflineStatus } from "@/components/offline-status";
import { AppShell } from "@/components/app-shell";
import { ProgressRecovery } from "@/components/progress-state";
import { Toaster } from "sonner";
import { APP_NAME } from "@/lib/app-name.mjs";
import { ogImageUrl, shareHost } from "@/lib/public-host";
import { useProgress } from "@/lib/progress-store";
import { useStoreReady } from "@/lib/transfer-merge";
import { resolveTheme, themeColorFor } from "@/lib/theme";
import { BICA_THEME } from "../../scripts/bica-theme.mjs";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  // Fixed for this Worker. A browser refetch has no request host and would drop the tags.
  loader: () => shareHost(),
  staleTime: Number.POSITIVE_INFINITY,
  head: ({ loaderData }) => {
    const host = loaderData ?? "";
    const ogImage = ogImageUrl(host);
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: APP_NAME },
        {
          name: "description",
          content:
            "European Portuguese in sips — byte-sized lessons from A1 to C2, with quizzes and café conversations.",
        },
        { name: "apple-mobile-web-app-title", content: APP_NAME },
        { name: "apple-mobile-web-app-status-bar-style", content: "black" },
        { name: "twitter:card", content: "summary_large_image" },
        { property: "og:type", content: "website" },
        { property: "og:title", content: APP_NAME },
        {
          property: "og:description",
          content: "European Portuguese, twenty minutes at a time.",
        },
        ...(ogImage
          ? [
              { property: "og:image", content: ogImage },
              { property: "og:image:width", content: "1200" },
              { property: "og:image:height", content: "630" },
              { property: "og:image:alt", content: "Bica — European Portuguese in sips" },
              { name: "twitter:image", content: ogImage },
              { name: "twitter:title", content: APP_NAME },
            ]
          : []),
      ],
      links: [
        { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
        { rel: "stylesheet", href: appCss },
        { rel: "manifest", href: "/manifest.webmanifest" },
        { rel: "apple-touch-icon", href: "/icon-180.png", sizes: "180x180" },
      ],
      scripts: [
        {
          // Zod probes `new Function("")` to decide whether to JIT its parsers;
          // under the nonce CSP (#28) that is an eval report on every page. Its
          // config lives on globalThis, so this must run before any schema module
          // (z.config() in app code runs too late). The schemas are tiny.
          children: "globalThis.__zod_globalConfig={jitless:true};",
        },
      ],
    };
  },
  component: RootDocument,
});

function RootDocument() {
  // The CSP nonce (#28) for the one inline script we render ourselves.
  const nonce = useRouter().options.ssr?.nonce;
  return (
    <html lang="en" className="antialiased" suppressHydrationWarning>
      <head>
        <HeadContent />
        <meta name="theme-color" content={BICA_THEME} />
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t="system";var raw=localStorage.getItem("bica.progress.v1");if(raw){var s=JSON.parse(raw).state;if(s&&(s.theme==="light"||s.theme==="dark"||s.theme==="system"))t=s.theme}var dark=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",dark);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",dark?"#141922":"#1E4D73")}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(function(){var k="bica-module-reload";function stuck(m){return /importing a module script failed|failed to fetch dynamically imported module|failed to load module script/i.test(String(m||""))}function go(){try{if(sessionStorage.getItem(k)==="1")return;sessionStorage.setItem(k,"1")}catch(e){return}var done=function(){location.reload()};var t=[];if(navigator.serviceWorker){t.push(navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.map(function(r){return r.unregister()}))}))}if(window.caches){t.push(caches.keys().then(function(ks){return Promise.all(ks.map(function(x){return caches.delete(x)}))}))}Promise.all(t).then(done,done)}window.addEventListener("error",function(e){if(stuck(e&&e.message))go()});window.addEventListener("unhandledrejection",function(e){var r=e&&e.reason;if(stuck(r&&(r.message||r)))go()})})();`,
          }}
        />
        <ThemeSync />
        <PwaRegister />
        <PtVoiceNotice />
        <OfflineStatus />
        <RootOutlet />
        <Toaster
          position="top-center"
          toastOptions={{
            className: "font-sans bg-surface text-fg border-border",
          }}
        />
        <Scripts />
      </body>
    </html>
  );
}

function RootOutlet() {
  const ready = useStoreReady();
  if (ready === "failed") {
    return (
      <AppShell>
        <ProgressRecovery />
      </AppShell>
    );
  }
  return <Outlet />;
}

/** #329: keep the .dark class and theme-color meta in sync with the stored
 * theme preference after hydration. The inline script in <head> covers the
 * initial paint; this covers live changes from the ThemePicker and system
 * theme changes while the preference is "system". */
function ThemeSync() {
  const theme = useProgress((s) => s.theme);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const resolved = resolveTheme(theme, media.matches);
      document.documentElement.classList.toggle("dark", resolved === "dark");
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", themeColorFor(resolved));
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  return null;
}

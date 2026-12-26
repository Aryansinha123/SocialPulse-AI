import "./style.css";
import "./auth.css";
import "./theme.css";
import ThemeToggle from "./theme-toggle";
import Script from "next/script";
import { cookies } from "next/headers";
import { COOKIE, authConfigured } from "../lib/auth-core.mjs";
import { authState } from "../lib/auth-db.mjs";
import { AuthProvider } from "./auth-context";
import AdaptiveFavicon from "./adaptive-favicon";
export const metadata = { title: "AdIntel AI | Campaign planning", description: "Campaign planning with KuaiRand viewing and Criteo visit evidence" };
export default async function Layout({ children }) {
  const token = authConfigured() ? (await cookies()).get(COOKIE)?.value : undefined;
  const initial = await authState(token);
  return <html lang="en" suppressHydrationWarning><head><Script id="adintel-theme-init" strategy="beforeInteractive" dangerouslySetInnerHTML={{__html:'try{document.documentElement.dataset.theme=localStorage.getItem("adintel.theme")==="dark"?"dark":"light"}catch{}'}} /></head><body><ThemeToggle /><AdaptiveFavicon /><AuthProvider initial={initial}>{children}</AuthProvider></body></html>;
}


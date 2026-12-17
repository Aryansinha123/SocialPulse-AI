"use client";

import {useEffect} from "react";
import {usePathname} from "next/navigation";
import {faviconForPath} from "./favicon-routes.mjs";

const appIcon = /^\/icon\.svg(?:\?|$)/;

export default function AdaptiveFavicon() {
  const pathname = usePathname();
  useEffect(() => {
    const nextHref = faviconForPath(pathname);
    const head = document.head;
    const apply = () => {
      const native = [...head.querySelectorAll("link[href]")].filter((link) =>
        appIcon.test(link.getAttribute("href") || ""),
      );
      if (!native.length) return;
      const fallback = native.at(-1);
      const active = head.querySelector("link[data-adintel-route-icon]");
      // Never change a framework-owned href: Next uses it to reconcile metadata,
      // and changing it can create a second effective browser-tab icon.
      for (const link of native) {
        const rel = !nextHref && link === fallback ? "icon" : "";
        if (link.getAttribute("rel") !== rel) link.setAttribute("rel", rel);
      }
      if (nextHref) {
        const link = active || document.createElement("link");
        if (!active) {
          link.rel = "icon";
          link.type = "image/svg+xml";
          link.setAttribute("sizes", "32x32");
          link.setAttribute("data-adintel-route-icon", "");
        }
        if (link.getAttribute("href") !== nextHref) link.setAttribute("href", nextHref);
        if (!active) head.append(link);
      } else if (active) {
        active.remove();
      }
    };
    apply();
    // React can commit framework metadata after changing the route. Reconcile
    // that commit once it happens; there is no timer, animation, or polling.
    const observer = new MutationObserver(apply);
    observer.observe(head, {childList: true, subtree: true, attributes: true, attributeFilter: ["rel", "href"]});
    return () => observer.disconnect();
  }, [pathname]);
  return null;
}

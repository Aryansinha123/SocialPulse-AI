"use client";
import { useState } from "react";
import { PreferenceMount } from "./local_tools";
import { AccountPanel } from "./auth-ui";

const NAV_SECTIONS = [
  { name: "Campaign planning", links: [
    ["Campaign decisions", "/"],
    ["Advertiser guide", "/guide"],
    ["Campaign Manager", "/campaigns"],
    ["Budget scenarios", "/simulator"],
  ] },
  { name: "Content research", links: [
    ["Viewer groups", "/audiences"],
    ["Video predictor", "/predict"],
  ] },
  { name: "Evidence", links: [
    ["Models & reports", "/models"],
  ] },
];

const NAV_ICON_PATHS = {
  "/guide": "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 M16 8l-2 6-6 2 2-6z",
  "/": "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "/campaigns": "M4 10v4l13 5V5L4 10z M4 10H2v4h2 M7 15l2 6h3l-2-5 M20 9l2-1 M20 15l2 1",
  "/simulator": "M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M11 15v6",
  "/audiences": "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M17 4a4 4 0 0 1 0 7 M19 15a4 4 0 0 1 3 4v2",
  "/models": "M12 3l9 5-9 5-9-5 9-5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  "/predict": "M3 19l5-6 4 3 7-9 M15 7h4v4 M3 3v18h18",
};

function NavIcon({ url }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={NAV_ICON_PATHS[url]} /></svg>;
}

export default function Workspace({ active, label, title, intro, actions, children }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <main className={`workspace ${collapsed ? "workspace-collapsed" : ""}`}>
      <PreferenceMount />
      <aside className="workspace-side" aria-label="Sidebar navigation">
        <div className="workspace-side-top">
          <a className="workspace-brand" href="/" aria-label="AdIntel AI">
            <img className="workspace-brand-icon" src="/icon.svg" alt="" width="32" height="32" />
            <span className="workspace-brand-label">AdIntel AI</span>
          </a>
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            aria-controls="workspace-sidebar-nav"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M9 5v14" />
              <path d={collapsed ? "m13.5 9 3 3-3 3" : "m16.5 9-3 3 3 3"} />
            </svg>
          </button>
        </div>

        <nav id="workspace-sidebar-nav" aria-label="Workspace">
          {NAV_SECTIONS.map((section) => (
            <div className="workspace-group" key={section.name}>
              <p>{section.name}</p>
              {section.links.map(([text, url]) => (
                <a
                  href={url}
                  aria-current={active === url ? "page" : undefined}
                  aria-label={text}
                  key={url}
                  title={collapsed ? text : undefined}
                >
                  <span className="nav-icon" aria-hidden="true"><NavIcon url={url} /></span>
                  <span className="nav-text">{text}</span>
                </a>
              ))}
            </div>
          ))}
        </nav>
        <AccountPanel />
      </aside>

      <div className="workspace-body">
        <header className="workspace-header">
          <div className="workspace-header-copy">
            <p className="eng-kicker">{label}</p>
            <h1>{title}</h1>
            <p>{intro}</p>
          </div>
          {actions ? <div className="workspace-header-actions">{actions}</div> : null}
        </header>
        {children}
        <footer>Research prototype • No live ad delivery or billing • KuaiRand &amp; Criteo populations remain distinct</footer>
      </div>
    </main>
  );
}

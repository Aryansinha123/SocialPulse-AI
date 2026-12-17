"use client";
import { useState } from "react";
import { PreferenceMount } from "./local_tools";

const NAV_SECTIONS = [
  {
    name: "Workspace",
    links: [
      ["Overview", "/dashboard", "◫"],
      ["Campaign Manager", "/campaigns", "◷"],
      ["AI Targeting", "/targeting", "◎"],
      ["Campaign Simulator", "/simulator", "◈"],
    ],
  },
  {
    name: "Intelligence",
    links: [
      ["Audience Intelligence", "/audiences", "◉"],
      ["Behaviour Analytics", "/behaviour", "▤"],
      ["Performance Analytics", "/analytics", "▥"],
      ["Explainable AI", "/explainability", "✦"],
      ["Model Intelligence", "/models", "⬡"],
    ],
  },
  {
    name: "Manage",
    links: [
      ["Reports", "/reports", "⎙"],
    ],
  },
];

export default function Workspace({ active, label, title, intro, actions, children }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <main className={`workspace ${collapsed ? "workspace-collapsed" : ""}`}>
      <PreferenceMount />
      <aside className="workspace-side" aria-label="Sidebar navigation">
        <div className="workspace-side-top">
          <a className="workspace-brand" href="/dashboard" aria-label="AdIntel AI">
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
              {section.links.map(([text, url, icon]) => (
                <a
                  href={url}
                  aria-current={active === url ? "page" : undefined}
                  aria-label={text}
                  key={url}
                  title={collapsed ? text : undefined}
                >
                  <span className="nav-icon" aria-hidden="true">{icon}</span>
                  <span className="nav-text">{text}</span>
                </a>
              ))}
            </div>
          ))}
        </nav>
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

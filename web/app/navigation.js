export default function Navigation({ current }) {
  return <nav className="eng-nav project-nav" aria-label="Project reports">
    <span><b className="eng-logo" aria-hidden="true">A</b> AdIntel AI</span>
    <div><a href="/">Overview</a><a href="/models" aria-current={current === "models" ? "page" : undefined}>Model Intelligence</a>
      <a href="/engagement" aria-current={current === "engagement" ? "page" : undefined}>Engagement</a>
      <a href="/uplift" aria-current={current === "uplift" ? "page" : undefined}>Uplift</a></div>
  </nav>;
}

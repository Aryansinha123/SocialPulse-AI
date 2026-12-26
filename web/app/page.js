import Workspace from "./workspace";
import { Settings } from "./local_tools";
import ActiveBrief from "./targeting/active_brief";

export default function Home() {
  return <Workspace active="/" label="Planning workspace" title="Campaign decisions"
    intro="Start a draft, then use the studies and your cost assumptions to compare options."
    actions={<><a className="work-action" href="/guide">Advertiser guide</a>{" "}<a className="overview-link" href="/campaigns">Plan a campaign</a></>}>
    <ActiveBrief />
    <div className="work-grid">
      <section className="work-panel">
        <p className="eng-kicker">Audience Finder</p>
        <h2>Whom should I target?</h2>
        <p>Compare your randomized campaign results by segment. See whom to target, skip or leave out, and where evidence is limited.</p>
        <a className="work-action" href="/campaigns#audience">Import audience CSV</a>{" "}
        <a className="overview-link" href="/campaigns#finder">Find my audience</a>
      </section>
      <section className="work-panel">
        <p className="eng-kicker">KuaiRand / Video engagement</p>
        <h2>What should I show?</h2>
        <p>Compare viewing habits across KuaiRand groups. Use long-view predictions to choose video ideas to test.</p>
        <a className="work-action" href="/audiences">Compare cohorts</a>{" "}
        <a className="overview-link" href="/predict">Explain a prediction</a>
      </section>
      <section className="work-panel">
        <p className="eng-kicker">Your assumptions</p>
        <h2>How much should I spend?</h2>
        <p>Compare how far your budget could go at different impression costs and click rates. These scenarios use your assumptions.</p>
        <a className="work-action" href="/simulator">Compare scenarios</a>
      </section>
      <section className="work-panel">
        <p className="eng-kicker">Measurement guide</p>
        <h2>Did it work?</h2>
        <p>Compare conversion rates for customers randomly assigned to ads and a holdout group over the same period. Campaign results import is still in development.</p>
        <details><summary>How to calculate lift</summary>
          <p>Divide conversions by everyone assigned to each group, including people who never saw the ad. Subtract the holdout rate from the ad group rate.</p>
          <p>For example, 60 of 1,000 versus 40 of 1,000 gives 6% − 4% = 2 percentage points of lift. Check uncertainty before changing spend.</p>
        </details>
      </section>
    </div>
    <details id="preferences"><summary>Display preferences</summary><Settings /></details>
  </Workspace>;
}

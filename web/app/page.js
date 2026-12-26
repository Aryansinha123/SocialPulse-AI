import Workspace from "./workspace";
import { Settings } from "./local_tools";
import ActiveBrief from "./targeting/active_brief";

export default function Home() {
  return <Workspace active="/" label="Planning workspace" title="Advertising overview"
    intro="Start with a campaign goal. Check historical evidence separately from your own cost assumptions."
    actions={<a className="work-action" href="/campaigns">Plan a campaign</a>}>
    <ActiveBrief />
    <div className="work-grid">
      <section className="work-panel">
        <p className="eng-kicker">Criteo / Website visits</p>
        <h2>Does ranking beat random targeting?</h2>
        <p>Compare equal reach, check affordability and see how much additional visit lift the study supports.</p>
        <a className="work-action" href="/campaigns#decision">Check a visit goal</a>
      </section>
      <section className="work-panel">
        <p className="eng-kicker">KuaiRand / Video engagement</p>
        <h2>What holds attention?</h2>
        <p>Review historical viewing patterns or explain a long-view prediction. Neither measures ad clicks or purchase intent.</p>
        <a className="work-action" href="/audiences">Compare cohorts</a>{" "}
        <a className="overview-link" href="/predict">Explain a prediction</a>
      </section>
      <section className="work-panel">
        <p className="eng-kicker">Your assumptions</p>
        <h2>How sensitive is cost per click?</h2>
        <p>Change CPM and click rates, then compare saved hypothetical scenarios alongside their inputs.</p>
        <a className="work-action" href="/simulator">Compare scenarios</a>
      </section>
      <section className="work-panel">
        <p className="eng-kicker">Evidence</p>
        <h2>Review the research</h2>
        <p>Inspect holdout results, check model availability and export verified benchmark metrics.</p>
        <a className="work-action" href="/models">Models and reports</a>
      </section>
    </div>
    <details id="preferences"><summary>Display preferences</summary><Settings /></details>
  </Workspace>;
}

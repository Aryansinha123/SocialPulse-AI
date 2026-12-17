import Workspace from "../workspace";
import {Reports} from "../local_tools";
import ScheduleRecommender from "./schedule_recommender";

export default function Page() {
  return <Workspace active="/reports" label="Manage" title="Reports" intro="Export aggregate research results without raw user records.">
    <Reports />
    <ScheduleRecommender />
    <section className="work-panel" aria-labelledby="report-serving-checks">
      <h2 id="report-serving-checks">Serving experiment</h2>
      <p>The CSV contains offline model benchmarks. Candidate parity and isolated local latency are separate operational checks, not benchmark results.</p>
      <p><a className="overview-link" href="/models#candidate-title">Review candidate serving checks</a>{" | "}
        <a className="overview-link" href="/predict#candidate-title">Try the same-input comparison</a></p>
    </section>
  </Workspace>;
}

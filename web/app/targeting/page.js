import Workspace from "../workspace";
import ActiveBrief from "./active_brief";
export default function Page(){return <Workspace active="/targeting" label="Review" title="AI Targeting" intro="Use the available model evidence to judge an approach. These datasets are separate; neither creates a campaign audience.">
<ActiveBrief />
<div className="work-grid"><section className="work-panel"><h2>Behavior-informed</h2><p>KuaiRand predicts a long view from video duration, recommendation tab and time of day. The serving model is logistic regression. This is not predicted CTR.</p><a className="work-action" href="/predict">Try long-view prediction</a></section>
<section className="work-panel"><h2>Uplift-informed</h2><p>Criteo evaluates ad assignment and visit uplift in an aggregate randomized benchmark. There is no individual or campaign uplift estimate.</p><a className="work-action" href="/uplift">Read uplift evaluation</a></section>
<section className="work-panel"><h2>Manual strategy</h2><p>Record an intended strategy in the draft; no user profiles or ad audience memberships are generated.</p><a className="work-action" href="/simulator">Compare budget assumptions</a></section></div>
</Workspace>}

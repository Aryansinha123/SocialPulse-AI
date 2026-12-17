import Workspace from "../workspace"; import {DraftSummary} from "../local_tools";
import {Performance} from "../campaign_tools";
export default function Page(){return <Workspace active="/analytics" label="Intelligence" title="Performance Analytics" intro="Track what is observable: campaign draft state and separately labeled simulation.">
<DraftSummary /><Performance /><section className="work-panel"><h2>Live delivery is not connected</h2><p>Impressions, clicks, conversions, spend, revenue and ROAS require real campaign records. No actual values are shown.</p><a className="work-action" href="/simulator">Compare a hypothetical funnel in Simulator</a></section></Workspace>}

import Workspace from "../workspace";
import { CampaignEditor } from "../campaign_tools";
import CriteoPolicy from "../criteo-policy";

export default function Campaigns() {
  return <Workspace active="/campaigns" label="Plan" title="Campaign Manager"
    intro="Save a draft, check your audience CSV and compare strategies using historical evidence.">
    <nav className="flow-links" aria-label="Campaign steps">
      <a href="#draft">Draft</a><a href="#audience">Audience CSV</a><a href="#finder">Audience Finder</a><a href="#strategy">Strategy fit</a>
      <a href="#decision">Visit decision</a><a href="#comparison">Ranked vs random</a>
    </nav>
    <CampaignEditor />
    <div id="comparison"><CriteoPolicy /></div>
  </Workspace>;
}

import Workspace from "../workspace"; import {CampaignEditor} from "../campaign_tools";
import CriteoPolicy from "../criteo-policy";
export default function Page(){return <Workspace active="/campaigns" label="Plan" title="Campaign Manager" intro="Prepare a draft for review. AdIntel does not publish campaigns."><CampaignEditor /><CriteoPolicy showDecision /></Workspace>}

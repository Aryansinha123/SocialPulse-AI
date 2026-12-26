import Workspace from "../workspace";
import { Simulator } from "../campaign_tools";


export default function Page() {
  return (
    <Workspace
      active="/simulator"
      label="Compare"
      title="Campaign Simulator"
      intro="Explore your assumptions about clicks and costs. No ad delivery, actual spend or conversion data is connected."
    >
      <Simulator />

    </Workspace>
  );
}

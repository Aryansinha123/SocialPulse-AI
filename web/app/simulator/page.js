import Workspace from "../workspace";
import { Simulator } from "../campaign_tools";
import CounterfactualOptimizer from "./counterfactual";

export default function Page() {
  return (
    <Workspace
      active="/simulator"
      label="Compare"
      title="Campaign Simulator"
      intro="Compare hypothetical cost and click scenarios, then inspect separate fixed-allocation Criteo evidence."
    >
      <Simulator />
      <CounterfactualOptimizer />
    </Workspace>
  );
}

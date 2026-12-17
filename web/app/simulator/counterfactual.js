import CriteoPolicy from "../criteo-policy";

export default function CounterfactualOptimizer() {
  return <section aria-label="Offline evidence for simulation">
    <p className="overview-detail">The calculator above uses only your hypothetical spend and click assumptions. The study below compares equal-sized randomized Criteo allocations. It does not convert your budget, CPM, or impressions into measured visits, costs, or savings.</p>
    <CriteoPolicy />
  </section>;
}

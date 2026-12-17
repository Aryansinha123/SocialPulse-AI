import Explanation from "./explanation";
import Workspace from "../workspace";
export default function Page(){return <Workspace active="/explainability" label="Intelligence" title="Explainable AI" intro="Understand the valid inputs and limits before interpreting a result.">
<div className="work-grid"><section className="work-panel"><h2>What the live model uses</h2><ul><li>Video duration, log transformed.</li><li>Recommendation tab, one-hot encoded.</li><li>Time of day in UTC+08:00, encoded cyclically.</li></ul><a className="work-action" href="/predict">Try the engagement model</a></section>
<section className="work-panel"><h2>What it does not explain</h2><p>There are no computed SHAP values, personalized profiles, audience rankings, or campaign-specific treatment effects. Coefficients are not causal effects.</p><a className="work-action" href="/models">Review evaluation methodology</a></section></div><Explanation /></Workspace>}

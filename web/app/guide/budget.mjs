// Only validation order and reach determine the next change. Never search for a better test score.
export function budgetBoundary(study, input, plan) {
  if (!plan || plan.state === "pilot_evidence") return null;
  const options = study.validation_priority.map(cap =>
    study.test.policies.find(r => r.budget_pct === cap));
  if (!options.length || options.some(r => !Number.isSafeInteger(r?.selected) || r.selected <= 0)) return null;
  const index = plan.row ? options.findIndex(r=>r.budget_pct===plan.row.budget_pct) : options.length;
  if(index < 0) return null;
  if(index === 0) return {fixed:true};
  const reach = Math.min(...options.slice(0,index).map(r=>r.selected));
  const budget = reach * input.cost;
  if (!Number.isSafeInteger(budget) || budget <= input.budget) return null;
  return {fixed:false, budget, reach, priceLimit:Math.floor(input.budget/reach),
    shortfall:budget-input.budget};
}

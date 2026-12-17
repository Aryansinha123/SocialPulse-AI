const maxPaise = 100000000000;
const money = /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/;
const whole = /^(?:0|[1-9]\d{0,5})$/;
export class DecisionInputError extends Error {
  constructor(field,message) {super(message); this.field=field;}
}
function paise(text,field,label) {
  if(typeof text!=="string" || !money.test(text)) throw new DecisionInputError(field,label+" must be a positive amount in rupees with at most two decimal places.");
  const [a,b=""]=text.split(".");
  const result=Number(a)*100+Number(b.padEnd(2,"0"));
  if(!Number.isSafeInteger(result)||result<=0||result>maxPaise) throw new DecisionInputError(field,label+" must be between ₹0.01 and ₹1,00,00,00,000.");
  return result;
}
export function parseDecision(input) {
  const budget=paise(input.budget,"budget","Budget");
  const cost=paise(input.cost,"cost","Reach cost");
  if(typeof input.minimum!=="string" || !whole.test(input.minimum)) throw new DecisionInputError("minimum","Enter a whole minimum between 0 and 999,999 visits.");
  return {budget,cost,minimum:Number(input.minimum),capacity:Math.floor(budget/cost)};
}
function classify(lower,upper,minimum) {
  if(lower>0 && lower>=minimum) return "supported";
  if(upper<=0 || upper<minimum) return "no_supported_gain";
  return "pilot_threshold";
}
export function decidePointwise(study,input) {
  const rows=Array.isArray(study?.test?.policies)?study.test.policies:[];
  const row=rows.find(r=>r.budget_pct===study?.highlight_budget_pct);
  const qualified=r=>r?.support_pass && Array.isArray(r.paired_delta_ci95_visits) && r.paired_delta_ci95_visits.length===2 && r.paired_delta_ci95_visits.every(Number.isFinite);
  const exploratory=rows.filter(r=>r!==row && qualified(r) && r.selected<=input.capacity);
  if(!qualified(row)) return {state:"pilot_evidence",row:null,exploratory};
  const plan={row,exploratory,required:row.selected*input.cost};
  if(row.selected>input.capacity) return {...plan,state:"pilot_cap"};
  const [lower,upper]=row.paired_delta_ci95_visits;
  return {...plan,state:classify(lower,upper,input.minimum),unused:input.budget-plan.required};
}

export function decideSimultaneous(study,input) {
  const rows=Array.isArray(study?.test?.policies)?study.test.policies:[];
  const priority=Array.isArray(study?.validation_priority)?study.validation_priority:[];
  const shortlist=priority.map(cap=>rows.find(r=>r.budget_pct===cap)).filter(Boolean);
  // Budget and validation decide the cap; never move to another based on held-out scores.
  const row=shortlist.find(r=>r.selected<=input.capacity);
  const exploratory=rows.filter(r=>r!==row && r.support_pass && r.selected<=input.capacity);
  if(!row) return {state:shortlist.length?"pilot_cap":"pilot_evidence",row:null,exploratory,simultaneous:true};
  if(!row.support_pass || !Number.isFinite(row.simultaneous_lower95_visits))
    return {state:"pilot_evidence",row:null,exploratory,simultaneous:true,selectedBudget:row.budget_pct};
  const required=row.selected*input.cost;
  const state=classify(row.simultaneous_lower95_visits,row.paired_delta_ci95_visits[1],input.minimum);
  return {state,row,exploratory,required,unused:input.budget-required,simultaneous:true};
}

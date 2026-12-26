import {budgetBoundary} from "./app/guide/budget.mjs";
import assert from "node:assert/strict";
import {parseGoal} from "./app/copilot.mjs";
import {parseDecision,decideSimultaneous} from "./app/campaign-decision-math.mjs";
import {simulate} from "./app/campaign_math.mjs";

const url="http://127.0.0.1:"+(process.argv[2]||3000);
const response=await fetch(url+"/criteo-campaign-decision");
const {state,data}=await response.json();
assert.equal(state,"ready","Install the verified decision pair for this integration test");
const goal="My budget is INR 25000, ₹10 per person reached, at least 150 extra website visits.";
const manual=parseDecision({budget:"25000",cost:"10",minimum:"150"});
assert.deepEqual(parseGoal(goal).input, manual);
for(const bad of ["",goal.replace("INR ",""),goal.replace("INR","USD"),goal.replace("10","0"),goal.replace("150","1.5"),goal.split(",")[0],goal+" cap frequency",goal.replace("visits","clicks"),"budget INR 5, "+goal]){
  assert.throws(()=>parseGoal(bad),undefined,bad);
}
assert.throws(()=>simulate({budget:10000}));
assert.equal(simulate({budget:10000,cpm:100,ctr:2,improvement:50}).scenarioClicks,3000);
const decide=(study,input=manual)=>decideSimultaneous(study,input);
const result=decide(data);
assert.equal(result.state,"supported");
assert.equal(result.row.budget_pct,5);
assert.equal(decide(data,parseDecision({...parseGoal(goal).fields,budget:"24999.99"})).state,"pilot_cap");
assert.equal(decide(data,{...manual,minimum:202}).state,"pilot_threshold");
assert.equal(decide(data,{...manual,minimum:999999}).state,"no_supported_gain");
assert.equal(decide(null).state,"pilot_evidence");
const ample=parseDecision({budget:"200000",cost:"10",minimum:"0"});
for(const change of [{support_pass:false},{simultaneous_lower95_visits:null}]){
  const copy=structuredClone(data);
  Object.assign(copy.test.policies[0],change);
  const blocked=decide(copy,ample);
  assert.equal(blocked.state,"pilot_evidence");
  assert.equal(blocked.selectedBudget,5);
}
for(const route of ["simulate-policy","counterfactual","compile-policy"]){
  assert.equal((await fetch(url+"/"+route,{method:"POST",body:"{}"})).status,404);
}
assert.equal((await fetch(url+"/predict-engagement",{method:"POST",body:"x".repeat(65537)})).status,413);
console.log("PASS planner, Copilot, assumptions, evidence gates and bridge limits");

const short = parseDecision({budget:"24999.99",cost:"10",minimum:"250"});
const boundary = budgetBoundary(data,short,decide(data,short));
assert.equal(boundary.shortfall,1);
assert.equal(boundary.priceLimit,999);
assert.equal(boundary.budget,manual.budget);
assert.equal(budgetBoundary(data,manual,result).fixed,true);
assert.equal(budgetBoundary(data,manual,{state:"pilot_evidence"}),null);
console.log("PASS budget boundary, price rounding and missing evidence");

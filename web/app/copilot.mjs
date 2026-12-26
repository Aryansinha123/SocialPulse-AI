import {parseDecision} from "./campaign-decision-math.mjs";

// Consume the entire request. Never discard an unknown constraint.
const clauses = {
  budget: /^(?:my )?budget(?: is| of)?\s+(?:inr\s*|₹\s*)(\d+(?:\.\d+)?)$/i,
  cost: /^(?:at |cost(?: is| of)? )?(?:inr\s*|₹\s*)(\d+(?:\.\d+)?) per (?:reached person|person reached|person)$/i,
  minimum: /^(?:i want )?(?:at least|minimum(?: of)?) (\d+) (?:incremental|extra|additional) website visits?$/i,
};
const hints = {
  budget:"Give a budget in INR.",
  cost:"Specify INR per person reached.",
  minimum:"State at least how many extra website visits you want.",
};
export function parseGoal(text) {
  if(typeof text!=="string" || text.length>500) throw Error("Enter a goal of up to 500 characters.");
  const fields={};
  for(const part of text.trim().replace(/\.$/,"").replace(/\s+/g," ").split(/\s*(?:,|;|\band\b)\s*/i)){
    if(!part) throw Error("Enter one budget, reach price and website visit goal.");
    const key=Object.keys(clauses).find(k=>clauses[k].test(part));
    if(!key) throw Error("Unsupported or unclear clause “"+part+"”. Use only budget in INR, INR per person reached and at least a whole number of extra website visits.");
    if(key in fields) throw Error("Specify only one "+key+".");
    fields[key]=part.match(clauses[key])[1];
  }
  for(const key of Object.keys(clauses)) if(!(key in fields)) throw Error(hints[key]);
  return {fields, input:parseDecision(fields)};
}

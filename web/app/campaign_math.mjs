export const strategies = ["Manual", "Behavior-informed", "Uplift-informed"];
export const defaultDraft = { name: "", category: "", objective: "Website visits", budget: 10000, duration: 14, strategy: "Manual", audienceSegment: "" };
export const objectives = ["Website visits", "Awareness", "Engagement"];
export const limits = { budget: [1000,100000], cpm: [50,500], ctr: [.5,5], improvement: [0,100] };
function inside(value, bounds) { return Number.isFinite(value) && value >= bounds[0] && value <= bounds[1]; }
export function validSegment(value) { return value === undefined || value === "" || (typeof value === "string" && /^segment-[1-6]$/.test(value)); }
export function validDraft(d) {
  return !!d && typeof d.name === "string" && d.name.trim().length > 0 && d.name.length <= 80 &&
    typeof d.category === "string" && d.category.trim().length > 0 && d.category.length <= 80 &&
    objectives.includes(d.objective) && strategies.includes(d.strategy) && inside(d.budget, limits.budget) &&
    validSegment(d.audienceSegment) && Number.isInteger(d.duration) && inside(d.duration, [1,365]);
}
export function simulate({budget,cpm,ctr,improvement}) {
  if (![budget,cpm,ctr,improvement].every((v,i)=>inside(v,Object.values(limits)[i]))) throw Error("Assumption out of bounds");
  const impressions = budget / cpm * 1000;
  const baseClicks = impressions * ctr / 100;
  const scenarioCtr = ctr * (1 + improvement/100);
  const scenarioClicks = impressions * scenarioCtr / 100;
  return { impressions, baseClicks, scenarioClicks, baseCpc: budget/baseClicks, scenarioCpc: budget/scenarioClicks, scenarioCtr };
}

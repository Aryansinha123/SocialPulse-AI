import { parseCSV } from "./audience.mjs";

const columns = ["experiment_id","customer_id","assigned_at","segment","treatment","converted"];
export function historyGroups(text, days, now = Date.now()) {
  if (!Number.isInteger(days) || days < 1 || days > 365) throw Error("Enter a conversion window of 1–365 days.");
  const {headers,rows} = parseCSV(text);
  if (headers.length !== columns.length || !columns.every(k=>headers.includes(k)))
    throw Error("Use exactly the six history template headers, including segment.");
  const indexes = columns.map(k=>headers.indexOf(k));
  const seen = new Set(), groups = new Map();
  let experiment;
  for (const {cells,line} of rows) {
    const [exp,id,date,segment,t,y] = indexes.map(i=>cells[i]);
    const fail = message => { throw Error("Row "+line+" · "+message); };
    if ([id,exp,segment].some(v=>!v || v.trim()!==v || /[@\x00-\x1f]/.test(v)) ||
        id.length>128 || exp.length>128 || segment.length>80)
      fail("Provide pseudonymous IDs and a pre-assignment segment.");
    if (experiment && exp!==experiment) fail("Use a single experiment per file.");
    experiment=exp;
    if (seen.has(id)) fail("Duplicate customer. Keep one assignment per person.");
    seen.add(id);
    const time = Date.parse(date);
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(date) || !Number.isFinite(time) ||
        new Date(time).toISOString().replace(".000Z","Z")!==date)
      fail("Use a valid UTC timestamp such as 2025-01-01T00:00:00Z.");
    if (time+days*86400000>now) fail("The conversion window is still open. Wait for complete follow-up.");
    if (![t,y].every(v=>/^[01]$/.test(v))) fail("Treatment and converted must each be 0 or 1.");
    if (!groups.has(segment)) groups.set(segment,[{n:0,y:0},{n:0,y:0}]);
    const arm = groups.get(segment)[Number(t)];
    arm.n++;
    arm.y+=Number(y);
  }
  if (![0,1].every(i=>[...groups.values()].some(g=>g[i].n)))
    throw Error("Include both randomized ad and holdout assignments.");
  return {experiment, groups, days, size:rows.length};
}

const hold = {action:"Wait", group:"Insufficient evidence"};
function estimate(segment, count, arms, logFactor) {
  const row = {segment,count,...hold};
  if (!arms) return {...row, reason:segment ? "No matching historical segment." : "Missing audience segment."};
  const [c,t] = arms;
  row.arms = arms;
  if (Math.min(c.n,t.n)<50) return {...row,reason:"Need at least 50 assignments in each arm."};
  const without=c.y/c.n, withAd=t.y/t.n, delta=withAd-without;
  // Weighted Hoeffding bound on the difference of two independent sample means.
  const radius=Math.sqrt(logFactor*(1/c.n+1/t.n)/2);
  const baselineRadius=Math.sqrt(logFactor/(2*c.n));
  const low=Math.max(-1,delta-radius), high=Math.min(1,delta+radius);
  Object.assign(row,{without,withAd,delta,low,high});
  if (high<0) return {...row,action:"Suppress",group:"Do not disturb",reason:"Even the upper lift estimate is negative."};
  if (low>0) return {...row,action:"Target",group:"Persuadables",reason:"The entire lift interval is positive."};
  if (low>=-.03 && high<=.03) {
    if (without-baselineRadius>=.5) return {...row,action:"Skip",group:"Sure things",reason:"High organic conversion with little room for meaningful lift."};
    if (without+baselineRadius<=.1) return {...row,action:"Skip",group:"Lost causes",reason:"Low organic conversion and little measured lift."};
  }
  return {...row,reason:"The interval includes zero and does not establish a clear skip decision."};
}

export function scoreAudience(records, history) {
  const counts=new Map();
  let excluded=0;
  for (const r of records) {
    if (r.eligible!==1) { excluded++; continue; }
    counts.set(r.segment,(counts.get(r.segment)||0)+1);
  }
  // Two two-sided bounds per matched segment, family error at most 5%.
  const matches=[...counts.keys()].filter(s=>history.groups.has(s)).length;
  const logFactor=Math.log(4*Math.max(1,matches)/.05);
  const rows=Array.from(counts,([s,n])=>estimate(s,n,history.groups.get(s),logFactor));
  const totals={Target:0,Skip:0,Suppress:0,Wait:0};
  let extra=0, lower=0, upper=0;
  for (const row of rows) {
    totals[row.action]+=row.count;
    if (row.action==="Target") {
      extra+=row.delta*row.count;
      lower+=row.low*row.count;
      upper+=row.high*row.count;
    }
  }
  return {rows:rows.sort((a,b)=>b.count-a.count),totals,excluded,extra,lower,upper};
}

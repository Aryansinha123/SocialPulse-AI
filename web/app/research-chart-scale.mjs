export function policyScale(rows) {
  const numbers = [0];
  for (const row of rows) {
    if (!row.support_pass || !row.paired_delta_ci95_visits) continue;
    numbers.push(row.model_minus_random_incremental_visits,...row.paired_delta_ci95_visits);
  }
  const low = Math.min(...numbers), high = Math.max(...numbers);
  const desired = Math.max(1,(high-low)/4);
  const order = 10**Math.floor(Math.log10(desired));
  const step = [1,2,5,10].find(m=>m*order>=desired)*order;
  const min = low < 0 ? Math.floor(low/step)*step : 0;
  const max = high > 0 ? Math.ceil(high/step)*step : low === 0 ? step : 0;
  const ticks = Array.from({length:Math.round((max-min)/step)+1},(_,i)=>min+i*step);
  return {min,max,ticks,percent:(value)=>100*(value-min)/(max-min)};
}

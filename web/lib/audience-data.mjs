import { validateAudience } from "../app/campaigns/audience.mjs";
export function checkedRecords(records) {
  if(!Array.isArray(records)||records.length<1||records.length>50000)return {error:"Use 1 to 50,000 customers."};
  if(records.some(r=>!r||typeof r.customer_id!=="string"||![0,1].includes(r.eligible)||typeof r.segment!=="string"))
    return {error:"Invalid audience records."};
  return validateAudience({headers:["customer_id","eligible","segment"],rows:records.map((r,i)=>({line:i+2,cells:[r.customer_id,String(r.eligible),r.segment]}))},{customer_id:0,eligible:1,segment:2});
}

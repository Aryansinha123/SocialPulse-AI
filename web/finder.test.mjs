import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {historyGroups,scoreAudience} from "./app/campaigns/finder.mjs";
const template=readFileSync(new URL("./public/history-template.csv",import.meta.url),"utf8").replaceAll("\r","");
const one={eligible:1,segment:"Returning"};
test("small experiment, unmatched and excluded customers",()=>{
 const h=historyGroups(template,7);
 const plan=scoreAudience([one,{...one,eligible:0},{...one,segment:"X"}],h);
 assert.equal(plan.excluded,1);
 assert.equal(plan.totals.Wait,2);
 assert.equal(plan.extra,0);
});
test("protect assignment and history integrity",()=>{
 for(const [a,b] of [["0002","0001"],["pilot-1","other"],["0002",""],["Returning,1,1","Returning,1,"],["2025-01-01","2025-02-30"],["2025-01-01","2099-01-01"],["converted","exposure"],["0002","a@b"]])
   assert.throws(()=>historyGroups(template.replace(a,b),14));
 assert.throws(()=>historyGroups(template.replaceAll(",0,0",",1,0"),7));
 assert.throws(()=>historyGroups(template,0));
});
test("four decisions, abstention and lift against no ads",()=>{
 const arms=(a,b,n=5000)=>[a,b].map(y=>({n,y}));
 const groups=new Map([["A",arms(100,600)],["B",arms(5600,5600,7000)],["C",arms(140,140,7000)],["D",arms(600,100)],["E",arms(1750,1751)]]);
 const rows="AABCDE".split("").map(segment=>({eligible:1,segment}));
 const p=scoreAudience(rows,{groups});
 groups.set("B",arms(4000,4000));
 assert.equal(scoreAudience(rows,{groups}).totals.Wait,2);
 assert.deepEqual(p.totals,{Target:2,Skip:2,Suppress:1,Wait:1});
 assert.deepEqual(p.rows.map(r=>r.group),["Persuadables","Sure things","Lost causes","Do not disturb","Insufficient evidence"]);
 assert.ok(Math.abs(p.extra-.2)<1e-8 && p.lower>0 && p.upper>.2);
});
test("missing arm and weak signal never authorize targeting",()=>{
 const groups=new Map([["Returning",[{n:55,y:0},{n:50,y:2}]]]);
 assert.equal(scoreAudience([one],{groups}).totals.Wait,1);
 groups.get("Returning")[0].n=0;
 assert.equal(scoreAudience([one],{groups}).totals.Wait,1);
});


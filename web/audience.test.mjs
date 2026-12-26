import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseAudience,validateAudience} from "./app/campaigns/audience.mjs";

function check(text,override={}) {
  const file=parseAudience(text);
  return validateAudience(file,{...file.mapping,...override});
}
test("template preserves IDs, exclusions and segment count",()=>{
  const p=check(readFileSync(new URL("./public/audience-template.csv",import.meta.url),"utf8"));
  assert.equal(p.eligible,2);
  assert.equal(p.records.length,3);
  assert.equal(p.segments,2);
  assert.equal(p.records[0].customer_id,"0001");
});
test("BOM, aliases, CRLF, quotes, ignored columns",()=>{
  const p=check('\uFEFFUser ID,is_eligible,group,extra\r\n001,1,"A, ""B""","two\nlines"\r\n1,0,,x');
  assert.deepEqual(p.records[0],{customer_id:"001",eligible:1,segment:'A, "B"'});
  assert.equal(p.records.length,2);
});
test("ambiguous headers require manual mapping and distinct columns",()=>{
  const csv="ID,customer_id,opt_in\nx,001,0";
  assert.ok(check(csv).error);
  assert.ok(check(csv,{customer_id:2}).error);
  assert.equal(check(csv,{customer_id:1}).eligible,0);
});
test("invalid records block the entire file without disclosing IDs",()=>{
  const p=check("id,eligible\nsecret,1\nsecret,0\n,yes\nfoo@example.com,1");
  assert.equal(p.records,undefined);
  assert.equal(p.issues.length,4);
  assert.match(p.issues[0],/Row 3/);
  assert.doesNotMatch(JSON.stringify(p),/secret|example.com/);
});
test("bad structure and prohibited headers",()=>{
  for (const s of ["","id,eligible\n","ID,id\n1,1","id,email\nx,x","id,converted\nx,1","id,eligible\nx","id,eligible\nx,1,","id,eligible\n\"x,1","id,eligible\n\"x\"y,1","id,\nx,1"])
    assert.throws(()=>parseAudience(s));
});
test("row limit",()=>assert.throws(()=>parseAudience("id,eligible\n"+"x,1\n".repeat(50001)),/50,000/));

import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { COOKIE } from "../../../../lib/auth-core.mjs";
import { database, sessionUser, AuthError } from "../../../../lib/auth-db.mjs";
import { checkedRecords } from "../../../../lib/audience-data.mjs";
export const runtime = "nodejs";
const json = (body,status=200) => NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
async function context(request,params,write=false) {
  if(write && request.headers.get("origin") !== (process.env.AUTH_ORIGIN || request.nextUrl.origin))
    throw new AuthError(403,"Request origin is not allowed.");
  const user=await sessionUser(request.cookies.get(COOKIE)?.value);
  if(!user) throw new AuthError(401,"Sign in to access your audience.");
  const {campaign}=await params;
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(campaign))
    throw new AuthError(400,"Invalid campaign.");
  const db=await database();
  return {collection:db.collection("campaign_audiences"),key:user.id+":"+campaign,owner:user.id,campaign};
}
function safe(row) {
  if(!row || row.deleted) return null;
  return {records:row.records,eligible:row.eligible,segments:row.segments,version:row.version,savedAt:row.savedAt.toISOString()};
}
function failure(e) {
  if(e instanceof AuthError) return json({error:e.message},e.status);
  if(e.code===11000) return json({error:"Audience changed. Reload before saving."},409);
  return json({error:"Audience database is temporarily unavailable."},503);
}
async function body(request) {
  if(!request.headers.get("content-type")?.includes("application/json")) throw new AuthError(415,"JSON required.");
  const limit=12*1024*1024;
  if(Number(request.headers.get("content-length"))>limit) throw new AuthError(413,"Audience is too large.");
  const reader=request.body?.getReader();
  if(!reader) throw new AuthError(400,"Missing request.");
  const chunks=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw new AuthError(413,"Audience is too large.");}chunks.push(Buffer.from(value));}
  try { const x=JSON.parse(Buffer.concat(chunks).toString("utf8")); if(!x||typeof x!=="object"||Array.isArray(x))throw Error(); return x; }
  catch { throw new AuthError(400,"Invalid request."); }
}
export async function GET(request,{params}) {
  try { const {collection,key}=await context(request,params);const row=await collection.findOne({_id:key});return json({data:safe(row),deleted:Boolean(row?.deleted)}); }
  catch(e){return failure(e);}
}
export async function PUT(request,{params}) {
  try {
    const {collection,key,owner,campaign}=await context(request,params,true);
    const input=await body(request),version=input.version;
    if(version!=null && (typeof version!=="string"||!(/^[a-f0-9-]{36}$/i.test(version))))throw new AuthError(400,"Invalid version.");
    const result=checkedRecords(input.records);
    if(result.error)throw new AuthError(400,result.error);
    const row={...result,owner,campaign,version:randomUUID(),savedAt:new Date(),deleted:false};
    const filter=version?{_id:key,version,deleted:false}:{_id:key,deleted:true};
    const saved=await collection.updateOne(filter,{$set:row},{upsert:!version});
    if(!saved.matchedCount&&!saved.upsertedCount)throw new AuthError(409,"Audience changed. Reload before saving.");
    return json({data:safe(row)});
  }catch(e){return failure(e);}
}
export async function DELETE(request,{params}) {
  try {
    const {collection,key}=await context(request,params,true);
    const {version}=await body(request);
    if(typeof version!=="string"||!(/^[a-f0-9-]{36}$/i.test(version)))throw new AuthError(400,"Invalid version.");
    const result=await collection.updateOne({_id:key,version,deleted:false},{$set:{deleted:true,version:randomUUID(),savedAt:new Date()},$unset:{records:"",eligible:"",segments:""}});
    if(!result.matchedCount)throw new AuthError(409,"Audience changed. Reload before deleting.");
    return json({data:null,deleted:true});
  }catch(e){return failure(e);}
}

import { spawn } from "node:child_process";
import path from "node:path";

const GET = new Set(["/health","/metrics","/engagement-results","/engagement-experiment","/uplift-results","/behaviour-results","/audience-results","/advanced-benchmarks","/criteo-targeting-policy","/criteo-campaign-decision","/demo-checks","/api/engagement"]);
const POST = new Set(["/api/engagement","/predict-engagement","/engagement-explanation"]);
let active = 0;
const cap = 65536;
function response(body,status) { return Response.json(body,{status,headers:{"Cache-Control":"no-store"}}); }
async function limitedBody(request) {
  if (!request.body) return Buffer.alloc(0);
  const reader=request.body.getReader(), chunks=[];
  let size=0;
  try {
    for (;;) {
      const {value,done}=await reader.read();
      if (done) return Buffer.concat(chunks);
      size+=value.byteLength;
      if (size>cap){await reader.cancel();throw Error("too_large");}
      chunks.push(Buffer.from(value));
    }
  } finally {reader.releaseLock();}
}
export async function bridge(request,method,route) {
  if (!(method==="GET"?GET:POST).has(route)) return response({detail:"Not found"},404);
  if (active>=8) return response({detail:{message:"Local service busy; retry."}},503);
  active++;
  try {
    const body=method==="POST"?await limitedBody(request):Buffer.alloc(0);
    const root=path.resolve(process.cwd(),"..");
    const python=path.join(root,".venv",process.platform==="win32"?"Scripts":"bin",process.platform==="win32"?"python.exe":"python");
    const result=await new Promise((resolve,reject)=>{
      const child=spawn(python,["-B","-m","engagement_api.stdio_bridge",method,route],{
        cwd:root, windowsHide:true, shell:false, stdio:["pipe","pipe","ignore"],
      });
      const chunks=[]; let size=0;
      const timeout=setTimeout(()=>{child.kill();reject(Error("timeout"));},25000);
      child.stdout.on("data",chunk=>{
        size+=chunk.length;
        if (size>524288){child.kill();reject(Error("response_too_large"));}else chunks.push(chunk);
      });
      child.stdin.on("error",()=>{});
      child.on("error",e=>{clearTimeout(timeout);reject(e);});
      child.on("close",code=>{clearTimeout(timeout);if(code!==0){reject(Error("worker"));return;}
        try{resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));}catch(e){reject(e);}
      });
      child.stdin.end(body);
    });
    return response(result.body,result.status);
  } catch(e) {
    return e.message==="too_large"?response({detail:{message:"Request body too large."}},413):
      response({detail:{message:"Local analysis service unavailable. Verify the project Python environment."}},503);
  } finally {active--;}
}

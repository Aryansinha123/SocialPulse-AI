import {spawn} from "node:child_process";
import {isAbsolute, resolve} from "node:path";
import {existsSync} from "node:fs";
import {TextDecoder} from "node:util";

const BODY_LIMIT = 65536;
const FRAME_LIMIT = 6 * BODY_LIMIT + 1024;
const PENDING_LIMIT = 8;
const START_MS = 35000;
const CALL_MS = 5000;
const RETRY_DELAY_MS = 3000;
const MODEL = "kuairand_xgboost_candidate";
const DEFAULT = "kuairand_logistic_regression";
const idSymbol = Symbol.for("adintel.candidate-worker.v1");

function stateData(state,message){
  return {state,model_name:MODEL,default_model:DEFAULT,message};
}
function reply(body,status=200){
  return Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
}
function refused(method,state,message,status=503){
  const data=stateData(state,message);
  return reply(method==="GET" ? data : {...data, detail: message},method==="GET"?200:status);
}

function workerEnvironment(){
  const allowed=new Set(["SYSTEMROOT","WINDIR","PATH","PATHEXT","TEMP","TMP","USERPROFILE",
    "HOMEDRIVE","HOMEPATH","LOCALAPPDATA","APPDATA","USERNAME","COMSPEC","LANG","LC_ALL",
    "ADINTEL_XGBOOST_USER_SITE"]);
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>allowed.has(k.toUpperCase())));
  return {...env,OMP_NUM_THREADS:"1",OPENBLAS_NUM_THREADS:"1"};
}

function supervise(python,root,record){
  let resolveBoot, rejectBoot;
  const boot = new Promise((resolve,reject)=>{ resolveBoot=resolve; rejectBoot=reject; });
  const proc=spawn(python,["-I","-B","-c",
    "import runpy,sys; sys.path.insert(0,sys.argv.pop(1)); runpy.run_module('engagement_api.candidate_worker',run_name='__main__')",
    root],{cwd:root,shell:false,windowsHide:true,stdio:["pipe","pipe","ignore"],
           env:workerEnvironment()});
  let buffer=Buffer.alloc(0), nextId=0, ready=false, stopped=false;
  const waiting=new Map();
  const exit=()=>{ if(proc.exitCode===null&&!proc.killed) proc.kill(); };
  process.once("exit",exit);
  const launchTimer=setTimeout(()=>stop(Error("startup deadline")),START_MS);
  launchTimer.unref();

  function stop(error){
    if(stopped) return;
    stopped=true; ready=false;
    clearTimeout(launchTimer);
    rejectBoot(error);
    for(const q of waiting.values()){clearTimeout(q.timer);q.reject(error);}
    waiting.clear();
    record.retryAt=Date.now()+RETRY_DELAY_MS;
    if(proc.exitCode===null&&!proc.killed) proc.kill();
  }
  proc.on("close",()=>{
    process.removeListener("exit",exit);
    stop(Error("worker exited"));
    record.closed=true;
  });
  proc.on("error",()=>stop(Error("worker could not start")));
  proc.stdin.on("error",()=>stop(Error("request pipe unavailable")));
  proc.stdout.on("error",()=>stop(Error("response pipe unavailable")));
  proc.stdout.on("data",chunk=>{
    if(stopped) return;
    buffer=Buffer.concat([buffer,chunk]);
    let end;
    while((end=buffer.indexOf(10))>=0){
      if(end>FRAME_LIMIT){stop(Error("worker reply too large"));return;}
      let result;
      try{result=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,end)));}
      catch{stop(Error("invalid worker reply"));return;}
      buffer=buffer.subarray(end+1);
      if(!ready){
        if(result?.ready!==true||result?.protocol!==1){stop(Error("invalid worker startup"));return;}
        ready=true; clearTimeout(launchTimer); resolveBoot(); continue;
      }
      const q=waiting.get(result?.id);
      if(!q||![200,413,422,503].includes(result.status)||!result.body||typeof result.body!=="object"){
        stop(Error("unmatched worker reply"));return;
      }
      clearTimeout(q.timer); waiting.delete(result.id); q.resolve(result);
    }
    if(buffer.length>FRAME_LIMIT)stop(Error("worker frame too large"));
  });
  return {boot, call:async(method,body)=>{
    if(stopped||waiting.size>=PENDING_LIMIT)throw Error("candidate worker busy");
    await boot;
    if(stopped||waiting.size>=PENDING_LIMIT||nextId>=Number.MAX_SAFE_INTEGER)throw Error("candidate worker busy");
    const id=++nextId;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>stop(Error("candidate request deadline")),CALL_MS);
      timer.unref();
      waiting.set(id,{resolve,reject,timer});
      const frame=JSON.stringify({id,method,body})+"\n";
      if(Buffer.byteLength(frame)>FRAME_LIMIT){stop(Error("request envelope too large"));return;}
      proc.stdin.write(frame);
    });
  }};
}

async function boundedBody(request){
  if(!request.body) return "";
  const reader=request.body.getReader(), chunks=[];
  let size=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)return new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks));
      size+=value.byteLength;
      if(size>BODY_LIMIT){await reader.cancel();throw Error("too large");}
      chunks.push(Buffer.from(value));
    }
  } finally{reader.releaseLock();}
}

export async function candidateBridge(request,method){
  const python=process.env.ADINTEL_XGBOOST_PYTHON;
  if(!python)return refused(method,"disabled","XGBoost candidate is not enabled. The default predictor is unchanged.");
  // Next is launched from web/ by the existing start script. No request selects
  // the executable, working directory, artifact location, module, or arguments.
  const root=resolve(process.cwd(),"..");
  if(!isAbsolute(python)||!existsSync(python)||!existsSync(resolve(root,"engagement_api","candidate_worker.py"))){
    return refused(method,"unavailable","Candidate worker configuration is not ready.");
  }
  let body="";
  if(method==="POST"){
    try{body=await boundedBody(request);}
    catch(e){return e?.message==="too large"?reply({detail:"Request body too large."},413):reply({detail:"Request body must be UTF-8."},422);}
  }
  try{
    let record=globalThis[idSymbol];
    if(!record || (record.closed && Date.now()>=record.retryAt)){
      record={closed:false,retryAt:0, inflight:0};
      record.worker=supervise(python,root,record); globalThis[idSymbol]=record;
    }
    // Count requests immediately so boot cannot accumulate an unbounded backlog.
    if(record.inflight>=PENDING_LIMIT)throw Error("candidate worker busy");
    record.inflight++;
    try{
      const result=await record.worker.call(method,body);
      return reply(result.body,result.status);
    }finally{record.inflight--;}
  }catch{
    return refused(method,"unavailable","Candidate inference is unavailable. The default predictor is unchanged.");
  }
}

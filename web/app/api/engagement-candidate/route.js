import {candidateBridge} from "../../../candidate-bridge.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export function GET(request){return candidateBridge(request,"GET");}
export function POST(request){return candidateBridge(request,"POST");}

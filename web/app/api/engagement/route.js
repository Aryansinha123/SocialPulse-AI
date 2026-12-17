import {bridge} from "../../../python-bridge";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export function GET(request){return bridge(request,"GET","/api/engagement");}
export function POST(request){return bridge(request,"POST","/api/engagement");}

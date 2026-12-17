import {bridge} from "../../python-bridge";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request,{params}) {return bridge(request,"GET","/"+(await params).service);}
export async function POST(request,{params}) {return bridge(request,"POST","/"+(await params).service);}

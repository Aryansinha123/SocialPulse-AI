"""Invoke the existing ASGI application without opening a network socket."""
import asyncio
import json
import sys
from .main import app, health, metrics, predict

MAX_REQUEST = 65536
app.add_api_route("/api/engagement", predict, methods=["POST"])

@app.get("/api/engagement")
def dashboard_bundle():
    return {"health": health(), "metrics": metrics()}

async def call(method,path,body):
    messages=[]
    delivered=False
    async def receive():
        nonlocal delivered
        if not delivered:
            delivered=True
            return {"type":"http.request","body":body,"more_body":False}
        return {"type":"http.disconnect"}
    async def send(message):
        messages.append(message)
    await app({"type":"http","asgi":{"version":"3.0"},"http_version":"1.1","method":method,"scheme":"http",
               "path":path,"root_path":"","query_string":b"","headers":[(b"content-type",b"application/json")],
               "client":("127.0.0.1",0),"server":("127.0.0.1",3000)},receive,send)
    raw=b"".join(x.get("body",b"") for x in messages if x["type"]=="http.response.body")
    return {"status":messages[0]["status"],"body":json.loads(raw)}

def main():
    method,path=sys.argv[1:3]
    get={"/health","/metrics","/engagement-results","/engagement-experiment","/uplift-results","/behaviour-results","/audience-results","/advanced-benchmarks","/criteo-targeting-policy","/criteo-campaign-decision","/demo-checks","/api/engagement"}
    post={"/api/engagement","/predict-engagement","/engagement-explanation"}
    if path not in (get if method=="GET" else post if method=="POST" else ()):
        sys.exit(2)
    body=sys.stdin.buffer.read(MAX_REQUEST+1)
    if len(body)>MAX_REQUEST: sys.exit(2)
    print(json.dumps(asyncio.run(call(method,path,body)),allow_nan=False,separators=(",",":")))

if __name__=="__main__":
    main()

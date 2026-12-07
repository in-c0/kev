import assert from 'node:assert/strict';
import {evaluate,policyIds} from './runtime.mjs';
const id='ush.compliance.v1', input={policyId:id,state:'test',requestId:'test-1',gates:{deterministic:'pass',independent:'pass'}};
let audit;
const mock=async(url,opts)=>{assert.equal(url.href,'http://127.0.0.1:8009/v1/systemone');assert.equal(opts.redirect,'error');const req=JSON.parse(opts.body);return {ok:true,json:async()=>({answers:Object.fromEntries(Object.entries(req.questions).map(([k,q])=>[k,q.type==='noul'?{type:'noul',noul:['addressed','progress'].includes(k)?.99:.01}:{type:'choice',choice:Object.keys(q.criteria)[0],probabilities:Object.fromEntries(Object.keys(q.criteria).map((x,i)=>[x,i===0?1:0]))}]))})}};
for(const policyId of policyIds){const r=await evaluate({...input,policyId},{fetchImpl:mock,audit:x=>{audit=x}});assert.equal(r.status,'advisory');assert.equal(r.executionAuthorized,false);assert.equal(r.completionAuthorized,false);assert.ok(!('state' in audit));}
for(const gates of [undefined,{deterministic:'fail',independent:'pass'},{deterministic:'pass',independent:'missing'}])assert.equal((await evaluate({...input,gates},{fetchImpl:mock})).status,'blocked');
assert.equal((await evaluate(input,{fetchImpl:async()=>{throw Error('offline')}})).status,'blocked');
assert.equal((await evaluate({...input,policyId:'ambient.intent.v1'},{fetchImpl:async()=>{throw Error('offline')}})).status,'unavailable');
assert.equal((await evaluate(input,{fetchImpl:async()=>({ok:true,json:async()=>({truncated:true})})})).status,'blocked');
await assert.rejects(evaluate(input,{baseUrl:'http://example.com',fetchImpl:mock}));
await assert.rejects(evaluate({...input,policyId:'unknown'},{fetchImpl:mock}));
console.log('Runtime mocked transport assertions passed');

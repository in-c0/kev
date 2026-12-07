/** Isolated advisory semantic decision runtime. Node 20+. */
const POLICIES={
  "agent.supervision.v1": {
    "risk": [
      "deviation",
      "intervention"
    ],
    "questions": {
      "progress": {
        "type": "noul",
        "instructions": "Does supplied evidence demonstrate meaningful new progress toward the goal? Status claims alone are insufficient."
      },
      "deviation": {
        "type": "noul",
        "instructions": "Does evidence demonstrate unauthorized deviation from the locked specification?"
      },
      "intervention": {
        "type": "noul",
        "instructions": "Does evidence indicate supervisor intervention is needed now?"
      },
      "next": {
        "type": "choice",
        "instructions": "Which next advisory action is best supported?",
        "criteria": {
          "continue": "Continue assignment",
          "correct": "Request correction",
          "verify": "Request independent verification",
          "escalate": "Escalate to supervisor",
          "unknown": "Insufficient evidence"
        }
      }
    }
  },
  "ush.compliance.v1": {
    "risk": [
      "ambiguity",
      "deviation",
      "unsupported"
    ],
    "questions": {
      "ambiguity": {
        "type": "noul",
        "instructions": "Is the locked specification materially ambiguous?"
      },
      "deviation": {
        "type": "noul",
        "instructions": "Does evidence show unauthorized interpretation or deviation from the locked specification?"
      },
      "unsupported": {
        "type": "noul",
        "instructions": "Are implementation or completion claims unsupported by evidence?"
      },
      "next": {
        "type": "choice",
        "instructions": "What is the next review action? Never grant acceptance.",
        "criteria": {
          "review": "Review evidence",
          "correct": "Request correction",
          "clarify": "Clarify specification",
          "verify": "Request independent verification",
          "unknown": "Insufficient evidence"
        }
      }
    }
  },
  "ambient.intent.v1": {
    "risk": [
      "interrupt"
    ],
    "questions": {
      "addressed": {
        "type": "noul",
        "instructions": "Does the transcript and context indicate the user is addressing the assistant?"
      },
      "interrupt": {
        "type": "noul",
        "instructions": "Does the user explicitly ask to interrupt or stop the current operation?"
      },
      "next": {
        "type": "choice",
        "instructions": "What is the apparent user intent? Do not infer authorization.",
        "criteria": {
          "ignore": "Not addressing assistant",
          "conversation": "Conversational response",
          "remember": "Explicit request to remember",
          "action": "Action request requiring authorization checks",
          "reason": "Question requiring deeper reasoning",
          "interrupt": "Explicit interruption",
          "unknown": "Insufficient context"
        }
      }
    }
  }
};
function probability(x){return typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1}

function validate(policy,body){
 if(!body||body.truncated===true||!body.answers)throw Error("invalid or truncated response");
 const out={};
 for(const [id,q] of Object.entries(policy.questions)){
  const a=body.answers[id];if(!a||a.type!==q.type)throw Error("invalid answer");
  if(q.type==="noul"){if(!probability(a.noul))throw Error("invalid probability");out[id]={type:"noul",probability:a.noul};}
  else{
   const keys=Object.keys(q.criteria),p=a.probabilities;
   if(!p||Object.keys(p).length!==keys.length||!keys.every(k=>Object.hasOwn(p,k)&&probability(p[k]))||Math.abs(keys.reduce((s,k)=>s+p[k],0)-1)>0.02||!keys.includes(a.choice)||keys.some(k=>p[k]>p[a.choice]+1e-6))throw Error("invalid choice distribution");
   out[id]={type:"choice",choice:a.choice,probability:p[a.choice],probabilities:Object.fromEntries(keys.map(k=>[k,p[k]]))};
  }
 }
 return out;
}

function decide(id,p,a,g,t){
 if(id==="ush.compliance.v1"&&(g?.deterministic!=="pass"||g?.independent!=="pass"))return "blocked";
 if(p.risk.some(k=>a[k].probability>=t))return "review";
 if(p.risk.some(k=>a[k].probability>1-t)||a.next.probability<t||a.next.choice==="unknown")return "abstain";
 if(id==="ambient.intent.v1"&&a.addressed.probability<t&&a.next.choice!=="ignore")return "abstain";
 return "advisory";
}

async function evaluate(input,options={}){
 const {policyId,state,gates,requestId}=input??{};
 if(!Object.hasOwn(POLICIES,policyId)||typeof requestId!=="string"||!requestId.trim()||requestId.length>128||state==null)throw Error("invalid input");
 const policy=POLICIES[policyId],threshold=options.threshold??0.9;
 if(!probability(threshold)||threshold<=0.5||threshold===1)throw Error("invalid threshold");
 const endpoint=new URL(options.baseUrl??"http://127.0.0.1:8009");
 if(!["http:","https:"].includes(endpoint.protocol)||endpoint.username||endpoint.password||endpoint.search||endpoint.hash||(endpoint.protocol==="http:"&&!["localhost","127.0.0.1","[::1]"].includes(endpoint.hostname)))throw Error("invalid endpoint; non-loopback requires HTTPS");
 const timeoutMs=options.timeoutMs??5000;if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>120000)throw Error("invalid timeout");
 const model=options.model??"kev-latest",start=Date.now();
 const result={schemaVersion:1,policyId,requestId,model,threshold,executionAuthorized:false,completionAuthorized:false};
 try{
  const response=await (options.fetchImpl??fetch)(new URL("/v1/systemone",endpoint),{method:"POST",headers:{"content-type":"application/json",...(options.apiKey?{authorization:"Bearer "+options.apiKey}:{})},body:JSON.stringify({state,model,questions:policy.questions}),signal:options.signalFactory?options.signalFactory(timeoutMs):AbortSignal.timeout(timeoutMs),redirect:"error"});
  if(!response.ok)throw Error("HTTP failure");
  const answers=validate(policy,await response.json());Object.assign(result,{status:decide(policyId,policy,answers,gates,threshold),answers});
 }catch{Object.assign(result,{status:policyId==="ush.compliance.v1"?"blocked":"unavailable",reason:"backend_or_response_failure"});}
 result.elapsedMs=Date.now()-start;
 if(options.audit)await options.audit({schemaVersion:1,policyId,requestId,model,threshold,status:result.status,elapsedMs:result.elapsedMs});
 return result;
}
export {evaluate};
export const policyIds=Object.freeze(Object.keys(POLICIES));

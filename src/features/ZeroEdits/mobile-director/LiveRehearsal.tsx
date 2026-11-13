import React, {useEffect,useRef,useState} from "react";

type Props = {video: React.RefObject<HTMLVideoElement>; beatIndex:number; query:string};
export default function LiveRehearsal({video,beatIndex,query}:Props) {
  const [on,setOn]=useState(false), [hint,setHint]=useState("");
  const beat=useRef(beatIndex); beat.current=beatIndex;
  useEffect(()=>{
    if (!on) return;
    let ended=false, timer=0;
    const controller=new AbortController();
    const stop=()=>{void fetch("/api/mobile-director/live/stop"+query,{method:"POST",keepalive:true}).catch(()=>{});};
    async function post(path:string,body?:unknown) {
      const response=await fetch("/api/mobile-director/live/"+path+query,{method:"POST",signal:controller.signal,
        headers:{"Content-Type":"application/json"},body:JSON.stringify(body || {})});
      const data=await response.json().catch(()=>({}));
      if (!response.ok) throw Error(data.error || "Live rehearsal disconnected.");
      return data;
    }
    const canvas=document.createElement("canvas");
    async function frame() {
      const v=video.current;
      if (ended) return;
      try {
        if (v && v.readyState>=2 && v.videoWidth && v.videoHeight) {
          canvas.width=Math.min(v.videoWidth,448);
          canvas.height=Math.round(canvas.width*v.videoHeight/v.videoWidth);
          canvas.getContext("2d")?.drawImage(v,0,0,canvas.width,canvas.height);
          const jpeg=canvas.toDataURL("image/jpeg",0.55).split(",")[1];
          const data=await post("frame",{jpeg,beatIndex:beat.current});
          if (!ended && data.hint) setHint(data.hint);
        }
        if (!ended) timer=window.setTimeout(frame,1000);
      } catch(e) { if (!ended) {setHint((e as Error).message);setOn(false);} }
    }
    setHint("Connecting to Vertex Live…");
    post("start").then(()=>{if (!ended) {setHint("Live rehearsal connected.");void frame();}}).catch(e=>{if (!ended){setHint(e.message);setOn(false);}});
    const hide=()=>{if (document.hidden) setOn(false);};
    document.addEventListener("visibilitychange",hide);
    return ()=>{ended=true;clearTimeout(timer);controller.abort();stop();document.removeEventListener("visibilitychange",hide);};
  },[on,query,video]);
  return <section className="space-y-1"><button type="button" className="rounded-xl border border-white/25 px-4 py-2" onClick={()=>setOn(!on)}>{on?"Stop Gemini Live":"Rehearse with Gemini Live"}</button>
    <p className="text-xs text-white/70">Shares camera frames with Gemini for up to one minute. Coaching appears here. Microphone audio stays out of the Live session.</p>
    {hint && <p role="status">{hint}</p>}</section>;
}

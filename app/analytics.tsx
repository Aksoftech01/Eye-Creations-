"use client";
import { useEffect, useRef, useState } from "react";
type Event = {
  event: string;
  transaction_id?: string;
  value?: number;
  item_id?: string;
};
export function Analytics({
  ga,
  gtm,
  meta,
  events,
}: {
  ga: string;
  gtm: string;
  meta: string;
  events: Event[];
}) {
  const [choice, update] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const consent = localStorage.getItem("ec-consent");
    if (consent === "yes") {
      const list = events.filter(
        (e) =>
          !e.transaction_id ||
          !localStorage.getItem("tracked:" + e.transaction_id),
      );
      if (frame.current && !frame.current.srcdoc) {
        const data = JSON.stringify({ ga, gtm, meta, list }).replaceAll(
          "<",
          "\\u003c",
        );
        frame.current.srcdoc = `<!DOCTYPE html><meta name="referrer" content="no-referrer"><script>
const {ga,gtm,meta,list}=${data}
function load(src){const s=document.createElement('script');s.src=src;s.async=true;document.head.appendChild(s)}
window.dataLayer=[];function gtag(){dataLayer.push(arguments)}
if(gtm){dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});load('https://www.googletagmanager.com/gtm.js?id='+gtm)}
if(ga){gtag('js',new Date());gtag('config',ga,{send_page_view:false,allow_google_signals:false});load('https://www.googletagmanager.com/gtag/js?id='+ga)}
if(meta){const f=window.fbq=function(){f.callMethod?f.callMethod.apply(f,arguments):f.queue.push(arguments)};f.queue=[];f.loaded=true;f.version='2.0';load('https://connect.facebook.net/en_US/fbevents.js');f('init',meta)}
for(const {event,item_id,...rest} of list){
const payload={...rest,currency:'INR',items:item_id?[{item_id}]:[]}
if(gtm)dataLayer.push({event,ecommerce:payload})
if(ga)gtag('event',event,payload)
if(meta)fbq('track',({view_item:'ViewContent',add_to_cart:'AddToCart',begin_checkout:'InitiateCheckout',purchase:'Purchase',page_view:'PageView'})[event],payload)
}
</script>`;
        for (const e of list)
          if (e.transaction_id)
            localStorage.setItem("tracked:" + e.transaction_id, "1");
      }
    }
    queueMicrotask(() => update(consent || "ask"));
  }, [events, ga, gtm, meta]);
  function choose(v: string) {
    localStorage.setItem("ec-consent", v);
    location.reload();
  }
  return (
    <div className="row my-5">
      <iframe
        sandbox="allow-scripts"
        hidden
        title="Consented measurement"
        referrerPolicy="no-referrer"
        ref={frame}
      />
      {choice === "ask" ? (
        <>
          Allow analytics and advertising measurement for this shop?
          <button onClick={() => choose("yes")}>Allow</button>
          <button className="choice" onClick={() => choose("no")}>
            Decline
          </button>
        </>
      ) : (
        <button className="choice" onClick={() => choose("ask")}>
          Privacy choices
        </button>
      )}
    </div>
  );
}

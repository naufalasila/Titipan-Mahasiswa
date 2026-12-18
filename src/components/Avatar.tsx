"use client";

import { useState } from "react";

export function Avatar({name,src,large=false}:{name:string;src?:string;large?:boolean}) {
  const [failed,setFailed]=useState<string>();
  const initial=Array.from(name.trim())[0]?.toLocaleUpperCase("id") || "?";
  return <span className={"profile-avatar"+(large?" large":"")} aria-hidden="true">
    {src && failed!==src
      // Private same-origin image: the browser must send the member's session cookie.
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={src} alt="" onError={()=>setFailed(src)} />
      : initial}
  </span>;
}

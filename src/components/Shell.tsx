"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, reason, type Account } from "@/lib/api";
import { Brand } from "./Icons";
import { Avatar } from "./Avatar";
import { PagePanel } from "./PagePanel";
import { BottomNav } from "./BottomNav";

const User = createContext<{user:string; update:(a:Account)=>void} | null>(null);
export const useUser = () => useContext(User)?.user ?? "";
export function useUpdateAccount() {
  const ctx=useContext(User);
  if(!ctx) throw new Error("Profil harus berada di area anggota.");
  return ctx.update;
}
export function Alert({ text }: { text?: string }) {
  return text ? <p className="alert" role="alert">{text}</p> : null;
}

function Guest({ home }: { home: boolean }) {
  return <main className="main stack">
    <PagePanel eyebrow="TITIPAN KAMPUS" title={home ? "Papan titipan" : "Masuk untuk melanjutkan"} icon="board"
      description={home ? "Masuk untuk melihat papan atau memasang titipanmu." : "Gunakan akunmu untuk membuka halaman ini."}/>
    <div className="card stack-sm"><Link className="primary" href="/masuk">Masuk</Link>
      <Link className="secondary" href="/daftar">Buat akun</Link></div>
  </main>;
}

export function Shell({ children }: { children: ReactNode }) {
  const [account,setAccount] = useState<Account | null>(null), [err,setErr]=useState(""), [attempt,retry]=useState(0);
  const path=usePathname(), auth=path==="/masuk" || path==="/daftar", user=account?.user || "", chat=!!user && path.startsWith("/ruang/");
  useEffect(()=>{
    const ac=new AbortController();
    api<Account>("/me","GET",undefined,ac.signal).then(a=>{
      if(ac.signal.aborted)return;
      if(a.role==="admin"){window.location.replace("/admin");return;}
      setAccount(a);
    })
      .catch(e=>{if(!ac.signal.aborted)setErr(reason(e));});
    const ended=()=>{ac.abort(); window.location.replace("/");};
    const restore=(event: PageTransitionEvent)=>{if(event.persisted)window.location.reload();};
    window.addEventListener("titipan:keluar",ended);window.addEventListener("pageshow",restore);
    return ()=>{ac.abort();window.removeEventListener("titipan:keluar",ended);window.removeEventListener("pageshow",restore);};
  },[attempt]);
  return <div className={"shell"+(chat?" in-chat":"")}><User.Provider value={{user,update:setAccount}}>
    {!chat && <header className="top"><Brand/>{user ? <Link className="profile-link" href="/profile" aria-label={`Buka profil ${account?.name || "saya"}`} aria-current={path==="/profile"?"page":undefined}>
      <Avatar name={account?.name ?? ""} src={account?.avatar}/>
    </Link> : <span className="pill">Tamu</span>}</header>}
    {err && <div className="card"><Alert text={err}/><button className="secondary" onClick={()=>{setErr("");retry(n=>n+1);}}>Coba lagi</button></div>}
    {auth || user ? children : path==="/" || account ? <Guest home={path==="/"}/> : <main className="main"><p role="status">Memuat sesi…</p></main>}
    {!chat && !auth && <BottomNav path={path}/>}
  </User.Provider></div>;
}

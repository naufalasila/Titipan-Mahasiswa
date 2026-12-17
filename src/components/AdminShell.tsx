"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, reason } from "@/lib/api";
import { adminLinks, adminLogin } from "@/lib/admin-nav";
import { Brand, Icon } from "./Icons";

export function AdminShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [error,setError] = useState(""), [busy,setBusy] = useState(false);
  useEffect(() => {
    const expired = () => window.location.replace(adminLogin(path));
    const restored = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
    window.addEventListener("titipan:keluar",expired);
    window.addEventListener("pageshow",restored);
    return () => { window.removeEventListener("titipan:keluar",expired); window.removeEventListener("pageshow",restored); };
  }, [path]);
  async function logout() {
    setBusy(true);
    try { await api("/logout","POST"); window.location.replace("/"); }
    catch(e) { setError(reason(e)); setBusy(false); }
  }
  return <div className="admin-app">
    <header className="admin-header"><div className="admin-wrap"><div className="admin-brand"><Brand/><span>ADMIN</span></div>
      <button className="secondary" disabled={busy} onClick={logout} aria-label="Keluar akun"><Icon name="exit" size={16}/>Keluar</button>
    </div></header>
    <div className="admin-wrap admin-body"><nav aria-label="Navigasi admin" className="admin-nav">
      <p className="kicker">RUANG PENGELOLA</p>
      {adminLinks.map(item => <Link key={item.href} href={item.href} prefetch={false} aria-current={path===item.href?"page":undefined}>
        <Icon name={item.icon} size={19}/>{item.label}</Link>)}
    </nav><main className="admin-content">{error && <p className="alert" role="alert">{error}</p>}{children}</main></div>
  </div>;
}

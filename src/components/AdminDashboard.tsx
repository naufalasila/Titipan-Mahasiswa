"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { api, labels, reason, useLive, type Kind, type State } from "@/lib/api";
import { adminLinks } from "@/lib/admin-nav";
import { Icon } from "./Icons";

type UserRow = { id: string; name: string; email: string | null; lastLogin: string | null };
type ManagedUser = UserRow & { role: "member" | "admin"; method: "email" | "google" | "github" | "facebook"; canChangePassword: boolean };
const methods = { email: "Email & kata sandi", google: "Google", github: "GitHub", facebook: "Facebook" };
type Cancellation = { roomId: number; jobId: number; summary: string; runner: string; reason: string; time: string };
type JobRow = { id: number; summary: string; owner: string; area: string; deadline: string; kind: Kind; state: State };
type Summary = { userCount: number; active: number; finished: number; cancelCount: number; latestUsers: UserRow[] };
type JobView = "aktif" | "selesai";
type View = "ringkasan" | "user" | "batal" | JobView;
const time = (iso: string) => new Date(iso).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"});

function Report<T>({ view, children }: { view: View; children: (value: T) => ReactNode }) {
  const data = useLive<T>(`/admin/dashboard?view=${view}`,15000);
  if (data?.error) return <p role="alert" className="alert">{data.error}</p>;
  if (data?.value === undefined) return <p role="status" className="admin-box">Memuat laporan…</p>;
  return children(data.value);
}

function Heading({ title, description }: { title: string; description: string }) {
  return <header className="admin-hero"><p className="kicker">ADMINISTRASI · TITIPAN KAMPUS</p><h1>{title}</h1><p>{description}</p></header>;
}

function UserLine({ user: u, detail, children }: { user: UserRow; detail?: string; children?: ReactNode }) {
  return <li className="admin-user">
    <span aria-hidden="true" className="admin-initial">{Array.from(u.name)[0]}</span>
    <div><strong>{u.name}</strong><p>{u.email || "Email tidak dibagikan"}</p>{detail && <small>{detail}</small>}</div>
    <span className="admin-time">{u.lastLogin ? <>Login terakhir<br/><time dateTime={u.lastLogin}>{time(u.lastLogin)}</time></> : "Belum pernah masuk"}</span>
    {children}
  </li>;
}

export function AdminDashboard() {
  return <><Heading title="Dashboard admin" description="Pantau titipan kampus, pengguna, dan pembatalan klaim dari satu tempat."/>
    <Report<Summary> view="ringkasan">{report => <>
      <section aria-label="Ringkasan pemantauan" className="admin-metrics">
        {([["/admin/user",report.userCount,"pernah masuk"],["/admin/titipan/aktif",report.active,"titipan unik"],
          ["/admin/titipan/selesai",report.finished,"titipan unik"],["/admin/klaim/batal",report.cancelCount,"kejadian"]] as const).map(([href,value,unit])=>{
          const item = adminLinks.find(link=>link.href===href)!;
          return <Link key={href} href={href} prefetch={false} className="admin-metric">
            <span className="admin-metric-icon"><Icon name={item.icon}/></span><span>{item.label}</span>
            <strong>{value}</strong><small>{unit}</small></Link>;
        })}
      </section>
      <section className="admin-box"><div className="admin-section-head"><div><p className="kicker">AKUN</p><h2>Login terbaru</h2></div>
        <Link className="textlink" href="/admin/user">Semua pengguna <Icon name="arrow" size={16}/></Link></div>
        {report.latestUsers.length ? <ul className="admin-list">{report.latestUsers.map(u=><UserLine key={u.id} user={u}/>)}</ul> : <p className="muted">Belum ada login tercatat.</p>}</section>
    </>}</Report></>;
}

export function AdminUsers() {
  const [version, setVersion] = useState(0);
  const users = useLive<ManagedUser[]>("/admin/users", 15000, version);
  const [busy, setBusy] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ at: string; message: string; error?: boolean }>();
  const feedback = (at: string) => notice?.at === at &&
    <p role={notice.error ? "alert" : "status"} className={notice.error ? "alert" : "muted"}>{notice.message}</p>;

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy("create"); setNotice(undefined);
    try {
      await api("/admin/users", "POST", Object.fromEntries(data));
      form.reset();
      setNotice({ at: "create", message: "Akun anggota dibuat. Pengguna sudah bisa masuk dengan email dan kata sandinya." });
      setVersion(v => v + 1);
    } catch (e) { setNotice({ at: "create", message: reason(e), error: true }); }
    finally { setBusy(""); }
  }

  async function remove(user: ManagedUser) {
    const identity = [user.name, user.email, methods[user.method]].filter(Boolean).join(" · ");
    if (!window.confirm(`Hapus akun ${identity}?\n\nSemua sesi akan dicabut. Riwayat titipan dan chat tetap tersimpan sebagai “Akun dihapus”. Jika mendaftar lagi, pengguna mendapat akun baru tanpa akses ke riwayat lama.`)) return;
    setBusy(user.id); setNotice(undefined);
    try {
      await api(`/admin/users/${encodeURIComponent(user.id)}`, "DELETE");
      setNotice({ at: "list", message: `Akun ${user.name} dihapus.` });
      setVersion(v => v + 1);
    } catch (e) { setNotice({ at: user.id, message: reason(e), error: true }); }
    finally { setBusy(""); }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>, user: ManagedUser) {
    event.preventDefault();
    const form = event.currentTarget, data = new FormData(form);
    const password = data.get("newPassword");
    if (password !== data.get("confirmPassword")) {
      setNotice({ at: user.id, message: "Konfirmasi tidak sama dengan kata sandi baru.", error: true });
      return;
    }
    setBusy("password"); setNotice(undefined);
    try {
      await api(`/admin/users/${encodeURIComponent(user.id)}/password`, "POST", { newPassword: password });
      form.reset(); setEditing(null);
      setNotice({ at: user.id, message: "Kata sandi diubah. Pengguna harus masuk kembali di semua perangkat." });
    } catch (e) { setNotice({ at: user.id, message: reason(e), error: true }); }
    finally { setBusy(""); }
  }

  return <><Heading title="Pengguna" description="Kelola akun anggota dan lihat kapan pengguna terakhir masuk."/>
    <section className="admin-box stack-sm"><h2>Tambah akun anggota</h2>
      <form className="form admin-create" onSubmit={create}>
        <label>Nama tampilan<input name="name" required maxLength={80}/></label>
        <label>Email<input name="email" type="email" required maxLength={254}/></label>
        <label>Kata sandi<input name="password" type="password" autoComplete="new-password" required minLength={12} aria-describedby="admin-password-hint"/></label>
        <small id="admin-password-hint">Minimal 12 karakter, maksimal 72 byte. Bagikan hanya kepada pemilik akun melalui saluran pribadi.</small>
        <button className="primary" disabled={!!busy}>{busy === "create" ? "Menyimpan…" : "Tambah akun"}</button>
        {feedback("create")}
      </form>
    </section>
    <section className="admin-box"><h2>Daftar pengguna {users?.value && <span className="pill">{users.value.length}</span>}</h2>
      <p className="muted">Termasuk akun yang belum pernah masuk. Akun admin dan anggota dengan titipan atau klaim aktif tidak dapat dihapus.</p>
      {feedback("list")}
      {users?.error ? <p role="alert" className="alert">{users.error}</p> : !users?.value ? <p role="status">Memuat daftar pengguna…</p> :
        <ul className="admin-list admin-accounts">{users.value.map(u => <UserLine key={u.id} user={u} detail={`${u.role === "admin" ? "Admin" : "Anggota"} · ${methods[u.method]}`}>
          {u.role === "member" && <div className="admin-account-action">
            {u.canChangePassword && <button className="quiet" disabled={!!busy} aria-label={`Ubah kata sandi ${u.name}`} aria-expanded={editing === u.id} onClick={()=>{setEditing(editing === u.id ? null : u.id); setNotice(undefined);}}>Ubah kata sandi</button>}
            <button type="button" className="quiet" disabled={!!busy} aria-label={`Hapus akun ${u.name}`} onClick={()=>remove(u)}>{busy === u.id ? "Menghapus…" : "Hapus akun"}</button>
          </div>}
          {u.canChangePassword && editing === u.id && <form className="form admin-reset" aria-label={`Kata sandi untuk ${u.name}`} onSubmit={e=>changePassword(e,u)}>
            <label>Kata sandi baru<input type="password" autoComplete="new-password" name="newPassword" required minLength={12}/></label>
            <label>Konfirmasi kata sandi baru<input type="password" autoComplete="new-password" name="confirmPassword" required minLength={12}/></label>
            <small>Minimal 12 karakter, maksimal 72 byte. Menyimpan perubahan akan mengeluarkan pengguna ini dari semua perangkat. Titipannya tetap tersimpan.</small>
            <div className="flex flex-wrap gap-2"><button className="primary" disabled={!!busy}>{busy === "password" ? "Menyimpan…" : "Simpan kata sandi"}</button>
              <button type="button" className="secondary" disabled={!!busy} onClick={()=>{setEditing(null);setNotice(undefined);}}>Batal</button></div>
          </form>}
          {notice?.at === u.id && <div className="admin-account-feedback">{feedback(u.id)}</div>}
        </UserLine>)}</ul>}
    </section></>;
}

export function AdminJobs({ view }: { view: JobView }) {
  const active = view==="aktif";
  return <><Heading title={active?"Titipan aktif":"Titipan selesai"} description={active
    ?"Titipan terbuka sebelum tenggat, dalam negosiasi, dikerjakan, atau menunggu serah terima. Setiap titipan dihitung sekali."
    :"Titipan yang sudah selesai, termasuk riwayat sebelum fitur foto penyelesaian. Setiap titipan dihitung sekali."}/>
    <Report<JobRow[]> view={view}>{rows=><section className="admin-box"><h2>Daftar titipan <span className="pill">{rows.length}</span></h2>
      {!rows.length && <p className="muted">Belum ada titipan {view}.</p>}
      <ul className="admin-list">{rows.map(j=><li key={j.id}><div className="admin-item-head"><small>#{j.id} · {j.kind==="cetak"?"Titip cetak":"Titipan umum"}</small><span className="pill">{labels[j.state]}</span></div>
        <h3>{j.summary}</h3><p>Penitip: {j.owner} · {j.area}</p><small>Tenggat: <time dateTime={j.deadline}>{time(j.deadline)}</time></small></li>)}</ul>
    </section>}</Report></>;
}

export function AdminCancellations() {
  return <><Heading title="Pembatalan klaim" description="Klaim yang dilepas calon pelaksana saat negosiasi. Satu titipan bisa memiliki beberapa kejadian; ini bukan penolakan admin."/>
    <Report<Cancellation[]> view="batal">{rows=><section className="admin-box"><h2>Riwayat pembatalan <span className="pill">{rows.length} kejadian</span></h2>
      {!rows.length && <p className="muted">Belum ada pembatalan klaim yang tercatat dengan alasan.</p>}
      <ul className="admin-list">{rows.map(c=><li key={c.roomId}><div className="admin-item-head"><small>Titipan #{c.jobId} · Klaim #{c.roomId}</small><time dateTime={c.time}>{time(c.time)}</time></div>
        <h3>{c.summary}</h3><p>Calon pelaksana: {c.runner}</p><div className="admin-reason"><b>Alasan pembatalan</b><p>{c.reason}</p></div></li>)}</ul>
    </section>}</Report></>;
}

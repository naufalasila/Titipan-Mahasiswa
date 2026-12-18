"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, reason, type MemberProfile } from "@/lib/api";
import { Alert, useUpdateAccount } from "./Shell";
import { Avatar } from "./Avatar";
import { Icon } from "./Icons";

const methods = {email:"Email dan kata sandi",google:"Google",facebook:"Facebook",github:"GitHub"};

export function Profile() {
  const [profile,setProfile]=useState<MemberProfile>(), [loadError,setLoadError]=useState(""), [attempt,retry]=useState(0);
  const updateAccount=useUpdateAccount();
  useEffect(()=>{
    const ac=new AbortController();
    api<MemberProfile>("/profile","GET",undefined,ac.signal).then(p=>{
      if(!ac.signal.aborted){setProfile(p);updateAccount(p);}
    }).catch(e=>{if(!ac.signal.aborted)setLoadError(reason(e));});
    return ()=>ac.abort();
  },[attempt,updateAccount]);
  function saved(p:MemberProfile){setProfile(p);updateAccount(p);}
  return <main className="main stack">
    <header className="page-panel profile-title">
      {profile && <Avatar name={profile.name} src={profile.avatar} large/>}
      <div><p className="kicker">AKUN SAYA</p><h1>Profil saya</h1>{profile && <p>{profile.name}</p>}</div>
    </header>
    {profile ? <ProfileForms profile={profile} saved={saved}/> : loadError
      ? <div className="card stack-sm"><Alert text={loadError}/><button className="secondary" onClick={()=>{setLoadError("");retry(n=>n+1);}}>Coba lagi</button></div>
      : <p role="status">Memuat profil…</p>}
  </main>;
}

function ProfileForms({profile,saved}:{profile:MemberProfile;saved:(p:MemberProfile)=>void}) {
  const [name,setName]=useState(profile.name),[file,setFile]=useState<File>(),[fileKey,resetFile]=useState(0);
  const [busy,setBusy]=useState(false),[feedback,setFeedback]=useState<{field:string;message:string;error?:boolean}>();
  const method=methods[profile.method];
  async function submit(e:FormEvent,field:string,work:()=>Promise<void>,message:string){
    e.preventDefault();
    if(busy)return;
    setBusy(true);setFeedback(undefined);
    try {await work();setFeedback({field,message});}
    catch(e){setFeedback({field,message:reason(e),error:true});}
    finally {setBusy(false);}
  }
  function notice(field:string) {
    if(feedback?.field!==field)return null;
    return feedback.error ? <Alert text={feedback.message}/> : <p className="note" role="status">{feedback.message}</p>;
  }
  return <>
    <section className="card stack-sm" aria-label="Identitas akun">
      <h2>Identitas akun</h2>
      <dl className="profile-info"><dt>Metode masuk</dt><dd>{method}</dd><dt>Email</dt><dd>{profile.email || "Tidak dibagikan oleh penyedia"}</dd></dl>
      {profile.method!=="email" && <p className="hint">Nama dan foto mengikuti {method} saat masuk. Jika kamu mengubah salah satunya di sini, pilihanmu tetap dipakai tanpa mengubah akun {method}.</p>}
    </section>
    <section className="card stack" aria-label="Edit profil">
      <form className="form" onSubmit={e=>submit(e,"name",async()=>{
        const p=await api<MemberProfile>("/profile/name","POST",{name});saved(p);setName(p.name);
      },"Nama tampilan disimpan.")}>
        <label>Nama tampilan<input autoComplete="nickname" required maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
        <button className="secondary" disabled={busy || !name.trim() || name.trim()===profile.name}>Simpan nama</button>{notice("name")}
      </form>
      <form className="form" onSubmit={e=>submit(e,"photo",async()=>{
        if(!file || file.size>3*1024*1024)throw new Error("Pilih foto JPG atau PNG maksimal 3 MiB.");
        saved(await api<MemberProfile>("/profile/photo","POST",file));setFile(undefined);resetFile(n=>n+1);
      },"Foto profil disimpan.")}>
        <label>Foto profil<input key={fileKey} type="file" accept="image/jpeg,image/png" required onChange={e=>setFile(e.target.files?.[0])}/>
          <small>JPG atau PNG, maksimal 3 MiB dan 16 megapiksel. Bagian tengah foto akan dipakai.</small></label>
        <button className="secondary" disabled={busy || !file}>Simpan foto</button>{notice("photo")}
      </form>
    </section>
    {profile.canChangePassword ? <form className="card form" onSubmit={e=>{
      const form=e.currentTarget, values=new FormData(form);
      return submit(e,"password",async()=>{
        const {current,password,confirm}=Object.fromEntries(values);
        if(confirm!==password)throw new Error("Konfirmasi tidak sama dengan kata sandi baru.");
        await api("/profile/password","POST",{current,password,confirm});form.reset();
      },"Kata sandi diubah. Sesi lain telah dikeluarkan.");
    }}>
      <h2>Ubah kata sandi</h2>
      <label>Kata sandi saat ini<input type="password" autoComplete="current-password" name="current" required/></label>
      <label>Kata sandi baru<input type="password" autoComplete="new-password" name="password" minLength={12} required/><small>Minimal 12 karakter dan maksimal 72 byte.</small></label>
      <label>Konfirmasi kata sandi baru<input type="password" autoComplete="new-password" name="confirm" required/></label>
      <p className="hint">Sesi di perangkat lain akan dikeluarkan. Kamu tetap masuk di sini.</p>
      <button className="primary" disabled={busy}>Simpan kata sandi</button>{notice("password")}
    </form> : <p className="note">Kata sandi akun ini dikelola melalui {method}.</p>}
    <form className="stack-sm" onSubmit={e=>submit(e,"logout",async()=>{
      await api("/logout","POST");window.location.replace("/");
    },"Keluar dari akun.")}><button className="secondary" disabled={busy}><Icon name="exit"/>Keluar akun</button>{notice("logout")}</form>
  </>;
}

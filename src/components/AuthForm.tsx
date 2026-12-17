"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import googleIcon from "bootstrap-icons/icons/google.svg";
import facebookIcon from "bootstrap-icons/icons/facebook.svg";
import githubIcon from "bootstrap-icons/icons/github.svg";
import { api, reason, type Account } from "@/lib/api";
import { Alert } from "./Shell";
import { Icon } from "./Icons";
import styles from "./AuthForm.module.css";

const providers = [
  {id:"google",name:"Google",icon:googleIcon},
  {id:"facebook",name:"Facebook",icon:facebookIcon},
  {id:"github",name:"GitHub",icon:githubIcon},
] as const;
function socialMessage(provider:string, status:string){
  const name=providers.find(p=>p.id===provider)?.name;
  if(!name)return "";
  switch(status){
    case "setup":return `Login ${name} belum diaktifkan oleh pengelola. Kamu tetap bisa memakai email dan kata sandi.`;
    case "cancel":return `Login ${name} dibatalkan.`;
    case "expired":return `Permintaan login ${name} kedaluwarsa atau tidak cocok. Mulai lagi dari tombol ${name}.`;
    case "failed":return `Identitas ${name} tidak dapat dikonfirmasi. Coba masuk kembali.`;
    default:return "";
  }
}
export function AuthForm({register=false, provider="",status="", adminNext="/admin"}:{register?:boolean;provider?:string;status?:string;adminNext?:string}){
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError("");
    const fields=new FormData(e.currentTarget);
    try{
      await api(register?"/register":"/login","POST",Object.fromEntries(fields));
      const { role } = await api<Account>("/me");
      window.location.replace(role === "admin" ? adminNext : "/");
    }catch(e){setError(reason(e));setBusy(false);}
  }
  return <main className={styles.main}>
    <section className={styles.card} aria-labelledby="auth-title">
      <header className={styles.heading}><span className={styles.mark}><Icon name={register?"users":"enter"} size={27}/></span>
        <h1 id="auth-title">{register?"Buat akun":"Masuk dengan email"}</h1>
        <p>{register?"Daftar untuk memasang titipan. Akun ini bukan verifikasi status mahasiswa.":"Masuk untuk melihat titipan dan melanjutkan percakapanmu."}</p>
      </header>
      <form className={styles.form} onSubmit={submit}>
        {register && <label className={styles.field}><Icon name="users" size={17}/><span className="sr-only">Nama tampilan</span>
          <input name="name" placeholder="Nama tampilan" autoComplete="name" required maxLength={80}/></label>}
        <label className={styles.field}><Icon name="mail" size={17}/><span className="sr-only">Email</span>
          <input name="email" placeholder="Email" type="email" autoComplete="email" autoCapitalize="none" required maxLength={254}/></label>
        <label className={styles.field}><Icon name="lock" size={17}/><span className="sr-only">Kata sandi</span>
          <input type="password" name="password" placeholder="Kata sandi" autoComplete={register?"new-password":"current-password"} minLength={register?12:undefined} aria-describedby={register?"password-hint":undefined} required/></label>
        {register && <p className="hint" id="password-hint">Minimal 12 karakter, maksimal 72 byte.</p>}
        <Alert text={error}/><button className={`primary ${styles.submit}`} disabled={busy}>{busy?"Memproses…":register?"Buat akun":"Masuk"}</button>
      </form>
      <div className={styles.divider}>Atau lanjutkan dengan</div>
      <div className={styles.social}>{providers.map(p=><a key={p.id} href={`/api/auth/${p.id}`} aria-label={`Lanjutkan dengan ${p.name}`}>
        <Image src={p.icon} width={21} height={21} alt="" unoptimized/><span>{p.name}</span></a>)}</div>
      <Alert text={socialMessage(provider,status)}/>
      <p className={styles.switch}>{register?"Sudah punya akun?":"Belum punya akun?"} <Link href={register?"/masuk":"/daftar"}>{register?"Masuk":"Daftar"}</Link></p>
    </section>
    <Link className={styles.back} href="/"><Icon name="back" size={16}/> Kembali ke papan</Link>
  </main>;
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, canCompleteRoom, date, labels, nick, reason, rupiah, useLive, type Message, type Room } from "@/lib/api";
import { Alert, useUser } from "./Shell";
import { Icon } from "./Icons";
import { CompletionCamera } from "./CompletionCamera";

type Act = (action: string, data?: object) => Promise<boolean>;
function Agreement({ room: r, user, act, busy }: { room: Room; user: string; act: Act; busy: boolean }) {
  const [draft, setDraft] = useState<{ revision: number; details: string; tip: string } | null>(null);
  const [release, setRelease] = useState(false);
  const [why,setWhy]=useState("");
  const owner = r.owner === user;
  const name=(id:string)=> (id===r.owner?r.ownerName:r.runnerName) || nick(id);
  async function propose(e: FormEvent) {
    e.preventDefault();
    if (draft && await act("propose", { ...draft, tip: Number(draft.tip) })) setDraft(null);
  }
  return <details className="agreement"><summary>Rincian & kesepakatan <Icon name="chevron" size={16}/></summary><div className="agreement-body stack-sm">
    <h3>{r.summary}</h3><div className="meta"><span><Icon name="pin" size={14}/>{r.area}</span><span><Icon name="clock" size={14}/>{date(r.deadline)}</span></div>
    <p className="hint">Tawaran awal {rupiah(r.tip)} · Penitip {name(r.owner)} · Pelaksana {name(r.runner)}</p>
    {r.revision > 0 && <div className="terms"><div className="kicker">{r.state==="negosiasi"?`USULAN ${r.revision} · ${name(r.proposer)}`:"KESEPAKATAN BERSAMA"}</div><strong>{rupiah(r.finalTip!)}</strong><p>{r.details}</p><small>{r.ownerOK && r.runnerOK ? "Disetujui kedua pihak." : `Menunggu persetujuan ${name(r.proposer===r.owner ? r.runner : r.owner)}.`}</small></div>}
    {r.state==="negosiasi" && (draft ? <form className="form" onSubmit={propose}><label>Rincian usulan<textarea required maxLength={2000} value={draft.details} onChange={e=>setDraft({...draft,details:e.target.value})}/></label>
      <label>Tip usulan (Rp)<input type="number" min="0" max="9007199254740991" step="1" inputMode="numeric" required value={draft.tip} onChange={e=>setDraft({...draft,tip:e.target.value})}/></label>
      <p className="hint">Mengirim berarti kamu menyetujui rincian dan tip ini. Pihak lain harus menyetujui versi yang sama.</p>
      {draft.revision !== r.revision && <p className="note">Ada usulan baru. Tutup draf lalu baca usulan terbaru.</p>}
      <button className="primary" disabled={busy || draft.revision!==r.revision}>Kirim & setujui usulan</button><button type="button" className="secondary" onClick={()=>setDraft(null)}>Tutup draf</button>
    </form> : <>{r.revision>0 && r.proposer!==user && <button className="primary" disabled={busy} onClick={()=>act("agree",{revision:r.revision})}>Setujui usulan {r.revision}</button>}
      <button className="secondary" onClick={()=>setDraft({revision:r.revision,details:r.details,tip:r.finalTip?.toString()??""})}>{r.revision>0?"Ubah usulan":"Ajukan rincian & tip"}</button>
      {!owner && (release ? <form className="note stack-sm" onSubmit={e=>{e.preventDefault();void act("release",{reason:why.trim()});}}>
        <p>Percakapan akan ditutup. Jika tenggat belum lewat, titipan kembali ke papan.</p>
        <label>Alasan pembatalan<textarea required maxLength={500} value={why} onChange={e=>setWhy(e.target.value)}/><small>Alasan ini dapat dibaca admin, bukan oleh pengklaim berikutnya.</small></label>
        <div className="flex gap-2"><button className="danger" disabled={busy || !why.trim()}>Ya, lepas klaim</button><button type="button" className="secondary" onClick={()=>setRelease(false)}>Kembali</button></div></form> : <button className="quiet" onClick={()=>setRelease(true)}>Lepas klaim</button>)}</>)}
    {(r.state==="dikerjakan" || r.state==="serah_terima") && <p className="note">Saat serah terima, pelaksana mengirim foto lewat tombol Selesaikan. Tip dibayar langsung kepada pelaksana.</p>}
    {r.state==="selesai" && <p className="note">Titipan selesai. Aplikasi tidak memverifikasi pembayaran.</p>}
    {r.kind==="cetak" && <p className="hint">Biaya cetak dibayar penitip langsung ke toko terlebih dahulu, misalnya lewat QRIS toko. Foto bukti bukan konfirmasi pembayaran.</p>}
  </div></details>;
}

export function Chat({ id }: { id: string }) {
  const user = useUser(), router = useRouter(), url = `/rooms/${id}`;
  const [version, refresh] = useState(0), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [text, setText] = useState("");
  const [before, setBefore] = useState<number[]>([]);
  const [camera, setCamera] = useState(false);
  const info = useLive<Room>(url, 2000, version, true), page = useLive<Message[]>(`${url}/messages${before.length ? `?before=${before[before.length-1]}` : ""}`, 2000, version);
  const room = info?.value, msgs = page?.value;
  const file = useRef<HTMLInputElement>(null), scroll = useRef<HTMLDivElement>(null), follow = useRef(true);
  const newest = msgs?.[0]?.id;
  useEffect(() => {
    if (follow.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [newest, before]);
  async function act(action: string, data?: object) {
    setErr(""); setBusy(true);
    try {
      await api(`${url}/${action}`, "POST", data);
      if (action==="release") router.replace("/aktivitas");
      if (action==="messages" || action==="proof") { follow.current = true; setBefore([]); }
      return true;
    } catch (e) { setErr(reason(e)); return false; }
    finally { setBusy(false); refresh(x=>x+1); }
  }
  async function send(e: FormEvent) {
    e.preventDefault(); if (text.trim() && await act("messages",{ body:text })) setText("");
  }
  if (!room) return <main className="main stack"><Link className="textlink" href="/aktivitas"><Icon name="back"/> Aktivitas</Link>{info?.error ? <Alert text={info.error}/> : <p>Memuat percakapan…</p>}</main>;
  const other = room.owner === user ? room.runnerName || nick(room.runner) : room.ownerName || nick(room.owner);
  const runner = user === room.runner, canComplete = canCompleteRoom(room, user);
  return <main className="chat"><header className="chat-head"><Link className="icon-btn" href="/aktivitas" aria-label="Kembali ke aktivitas"><Icon name="back"/></Link><div className="avatar">{other[0]}</div><div className="grow"><h1>{other}</h1><div className="small">Chat privat · {labels[room.state]}</div></div>
    {runner && room.state!=="selesai" && <button className="primary" disabled={!canComplete || busy} aria-describedby={room.state==="negosiasi"?"complete-hint":undefined} onClick={()=>setCamera(true)}>Selesaikan</button>}</header>
    {runner && room.state==="negosiasi" && <p className="completion-hint hint" id="complete-hint">Sepakati rincian dan tip bersama penitip sebelum menyelesaikan titipan.</p>}
    {camera && canComplete && <CompletionCamera roomId={room.roomId} close={()=>setCamera(false)} saved={()=>{setCamera(false);follow.current=true;setBefore([]);refresh(v=>v+1);}}/>}
    <Agreement room={room} user={user} act={act} busy={busy}/><Alert text={err || info?.error || page?.error}/>
    <div className="messages" ref={scroll} onScroll={e=>{ const el=e.currentTarget; follow.current=el.scrollHeight-el.scrollTop-el.clientHeight < 80; }}>
      {msgs?.length===50 && <button className="pager" onClick={()=>{follow.current=false;setBefore(b=>[...b,msgs[msgs.length-1].id]);}}>Pesan sebelumnya</button>}
      <div className="chat-caption"><Icon name="lock" size={15}/> Hanya untuk penitip dan pelaksana</div>
      {msgs?.length===0 && <div className="empty-chat"><Icon name="chat" size={28}/><h3>{before.length ? "Awal percakapan" : "Mulai dari sapaan"}</h3><p>Bahas rincian titipan di sini. Buka “Rincian & kesepakatan” untuk menyepakati tip.</p></div>}
      {msgs && [...msgs].reverse().map(m => <div key={m.id} className={"bubble "+(m.sender===user?"sent":"received")}><p>{m.body}</p>
        {m.hasProof && <><a href={`/api${url}/proof/${m.id}`} target="_blank" rel="noreferrer"><img src={`/api${url}/proof/${m.id}`} alt={m.capturedAt?"Foto penyelesaian bertanda waktu dan lokasi":"Foto bukti yang dikirim penitip"} width={196} height={138}/></a><small>{m.capturedAt?`Lokasi: ${m.latitude?.toFixed(4)}, ${m.longitude?.toFixed(4)}`:"Belum diverifikasi oleh aplikasi."}</small></>}
        <time dateTime={m.createdAt}>{m.capturedAt?"Tercatat di server: ":""}{date(m.createdAt)}</time></div>)}
      {before.length>0 && <button className="pager" onClick={()=>{follow.current=true;setBefore(b=>b.slice(0,-1));}}>Pesan lebih baru</button>}
    </div>
    {room.state==="selesai" ? <div className="read-only">Titipan selesai · Percakapan hanya baca</div> :
      <form className="composer" onSubmit={send}>{room.kind==="cetak" && user===room.owner && <><button type="button" className="icon-btn" disabled={busy} aria-label="Kirim foto bukti" title="Kirim foto bukti" onClick={()=>file.current?.click()}><Icon name="clip"/></button>
        <input hidden type="file" ref={file} aria-label="Foto bukti cetak" accept="image/png,image/jpeg" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f){if(f.size>5*1024*1024)setErr("Ukuran foto maksimal 5 MiB.");else void act("proof",f);}}}/></>}
        <textarea rows={1} aria-label="Pesan" placeholder="Tulis pesan…" maxLength={2000} disabled={busy} value={text} onChange={e=>setText(e.target.value)}/><button type="submit" className="send" disabled={busy || !text.trim()} aria-label="Kirim pesan"><Icon name="send"/></button>
      </form>}</main>;
}

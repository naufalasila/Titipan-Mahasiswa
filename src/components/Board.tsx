"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, canCompleteRoom, date, isHandoverState, labels, nick, reason, rupiah, useLive, type Job, type Room } from "@/lib/api";
import { Alert, useUser } from "./Shell";
import { Icon } from "./Icons";
import { PagePanel } from "./PagePanel";
import { CompletionCamera } from "./CompletionCamera";

const filters = [
  { value: "semua", label: "Semua", icon: "board" },
  { value: "cetak", label: "Titip cetak", icon: "print" },
  { value: "umum", label: "Umum", icon: "bag" },
] as const;
const activityFilters = [...filters, { value: "riwayat", label: "Riwayat", icon: "clock" }] as const;
type Filter = (typeof activityFilters)[number]["value"];

export function Board({ mine = false }: { mine?: boolean }) {
  const user = useUser(), router = useRouter();
  const [filter, setFilter] = useState<Filter>("semua"), [busy, setBusy] = useState(0), [err, setErr] = useState(""), [refresh, setRefresh] = useState(0);
  const [cameraRoom, setCameraRoom] = useState<number | null>(null);
  const list = useLive<Job[]>(`/jobs?scope=${mine ? "mine" : "board"}`, 4000, refresh, cameraRoom !== null);
  const filtered = list?.value?.filter(j => filter === "semua" || (filter === "riwayat" ? j.state === "selesai" : j.kind === filter));
  const shown = mine ? filtered?.filter(j => j.state !== "selesai") : filtered;
  const history = mine ? filtered?.filter(j => j.state === "selesai") : undefined;
  const cameraJob = cameraRoom !== null && list?.value?.find(j => j.roomId === cameraRoom && j.runner === user && isHandoverState(j.state));
  async function claim(j: Job) {
    setBusy(j.id); setErr("");
    try { const r = await api<{ roomId: number }>(`/jobs/${j.id}/claim`, "POST"); router.push(`/ruang/${r.roomId}`); }
    catch (e) { setErr(reason(e)); setRefresh(c=>c+1); } finally { setBusy(0); }
  }
  async function openCamera(j: Job) {
    setBusy(j.id); setErr("");
    try {
      const room = await api<Room>(`/rooms/${j.roomId}`);
      if (canCompleteRoom(room, user)) setCameraRoom(room.roomId);
      else { setErr("Titipan tidak dapat diselesaikan. Periksa status dan kesepakatan terbaru."); setRefresh(v=>v+1); }
    } catch (e) { setErr(reason(e)); }
    finally { setBusy(0); }
  }
  return <main className="main stack">
    <PagePanel eyebrow={mine ? "BUKU TITIPAN" : "PAPAN MAHASISWA"} title={mine ? "Aktivitasku" : "Saling titip, saling bantu."} description={mine ? "Titipan yang kamu pasang atau ambil." : "Ada yang searah? Bantu teman kampus menuntaskan urusannya."}>
      <div className="filters" role="group" aria-label={mine ? "Filter aktivitas" : "Jenis titipan"}>{(mine ? activityFilters : filters).map(f => <button key={f.value} aria-pressed={filter===f.value} onClick={() => setFilter(f.value)}><span className="filter-disc"><Icon name={f.icon} size={21}/></span>{f.label}</button>)}</div>
    </PagePanel>
    <Alert text={err || list?.error}/>
    {!list && <p className="hint" role="status">Memuat titipan…</p>}
    {filter !== "riwayat" && <section className="stack-sm"><div className="section-title"><h2>{mine ? "Daftar aktivitas" : "Papan titipan"}</h2><span className="count-chip">{shown?.length ?? "…"} {mine ? "titipan" : "terbuka"}</span></div>
      {shown?.length === 0 && (history?.length ? <p className="hint">Tidak ada titipan yang sedang berjalan.</p> : <div className="empty"><Icon name="bag" size={28}/><h3>{mine ? "Belum ada aktivitas di sini" : "Belum ada titipan di sini"}</h3><p>{mine ? "Pasang titipan atau ambil titipan teman dari papan." : "Mulai papan ini dengan titipanmu sendiri."}</p><Link className="textlink" href="/pasang">Pasang titipan <Icon name="arrow" size={16}/></Link></div>)}
      {!!shown?.length && <div className="job-grid">{shown.map(j => <article className="card job" key={j.id}>
        <div className="job-top"><span className="job-icon"><Icon name={j.kind==="cetak"?"print":"bag"} size={19}/></span><span className="job-badge">{mine ? labels[j.state] : `#${j.id}`}</span></div>
        <div><p className="kind-label">{j.kind==="cetak"?"Titip cetak":"Titipan umum"}</p><h3>{j.summary}</h3></div>
        <div className="meta"><span><Icon name="pin" size={14}/>{j.area}</span><span><Icon name="clock" size={14}/>{date(j.deadline)}</span></div>
        <div className="job-foot"><div className="kicker">TAWARAN AWAL</div><strong>{rupiah(j.tip)}</strong><div className="small">{j.owner===user?"Titipanmu":`Dari ${j.ownerName || nick(j.owner)}`}</div></div>
        {j.roomId ? <Link className="job-action" href={`/ruang/${j.roomId}`}>Buka percakapan <Icon name="chat" size={15}/></Link> : j.owner!==user && <button className="job-action" disabled={!!busy} onClick={() => claim(j)}>{busy===j.id ? "Mengambil…" : "Klaim & mulai chat"}<Icon name="arrow" size={15}/></button>}
        {mine && j.roomId > 0 && j.runner === user && j.owner !== user && (j.state === "negosiasi" || isHandoverState(j.state)) && <>
          <button className="job-action" type="button" disabled={!!busy || j.state === "negosiasi"} aria-haspopup="dialog"
            aria-describedby={j.state === "negosiasi" ? `sepakat-${j.roomId}` : undefined} onClick={()=>openCamera(j)}>
            Selesaikan <Icon name="check" size={15}/>
          </button>
          {j.state === "negosiasi" && <p id={`sepakat-${j.roomId}`} className="small">Sepakati rincian dan tip bersama penitip terlebih dahulu.</p>}
        </>}
      </article>)}</div>}
    </section>}
    {mine && (filter === "semua" || filter === "riwayat" || !!history?.length) && <section className="stack-sm" aria-labelledby="history-heading"><div className="section-title"><h2 id="history-heading">Riwayat selesai</h2><span className="count-chip">{history?.length ?? "…"} titipan</span></div>
      {history?.length===0 && <p className="note">Titipan yang kamu selesaikan atau diselesaikan untukmu akan muncul di sini.</p>}
      {history?.map(j=><article className="card stack-sm" key={j.id}>
        <div className="kicker">{j.owner===user?"KAMU MENITIPKAN":"KAMU MENYELESAIKAN"}</div><h3>{j.summary}</h3>
        <p className="small">{j.owner===user?`Pelaksana: ${j.runnerName || nick(j.runner)}`:`Penitip: ${j.ownerName || nick(j.owner)}`}{j.completedAt && <> · <time dateTime={j.completedAt}>{date(j.completedAt)}</time></>}</p>
        {j.completionId ? <a className="secondary" target="_blank" rel="noreferrer" href={`/api/rooms/${j.roomId}/proof/${j.completionId}`}>Lihat foto penyelesaian</a> : <p className="hint">Tidak ada foto penyelesaian untuk titipan lama ini.</p>}
        <Link className="textlink" href={`/ruang/${j.roomId}`}>Buka percakapan <Icon name="chat" size={15}/></Link>
      </article>)}</section>}
    {mine && cameraJob && <CompletionCamera roomId={cameraJob.roomId} close={()=>setCameraRoom(null)}
      saved={()=>{setCameraRoom(null);setFilter("riwayat");setRefresh(v=>v+1);}}/>}
    </main>;
}

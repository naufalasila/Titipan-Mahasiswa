"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, date, labels, nick, reason, rupiah, useLive, type Job } from "@/lib/api";
import { Alert, useUser } from "./Shell";
import { Icon } from "./Icons";
import { PagePanel } from "./PagePanel";

const filters = [
  { value: "semua", label: "Semua", icon: "board" },
  { value: "cetak", label: "Titip cetak", icon: "print" },
  { value: "umum", label: "Umum", icon: "bag" },
] as const;

export function Board({ mine = false }: { mine?: boolean }) {
  const user = useUser(), router = useRouter();
  const [filter, setFilter] = useState("semua"), [busy, setBusy] = useState(0), [err, setErr] = useState(""), [refresh, setRefresh] = useState(0);
  const list = useLive<Job[]>(`/jobs?scope=${mine ? "mine" : "board"}`, 4000, refresh);
  const shown = list?.value?.filter(j => filter === "semua" || j.kind === filter);
  async function claim(j: Job) {
    setBusy(j.id); setErr("");
    try { const r = await api<{ roomId: number }>(`/jobs/${j.id}/claim`, "POST"); router.push(`/ruang/${r.roomId}`); }
    catch (e) { setErr(reason(e)); setRefresh(c=>c+1); } finally { setBusy(0); }
  }
  return <main className="main stack">
    <PagePanel eyebrow={mine ? "BUKU TITIPAN" : "PAPAN MAHASISWA"} title={mine ? "Aktivitasku" : "Saling titip, saling bantu."} description={mine ? "Titipan yang kamu pasang atau ambil." : "Ada yang searah? Bantu teman kampus menuntaskan urusannya."}>
      <div className="filters" role="group" aria-label="Jenis titipan">{filters.map(f => <button key={f.value} aria-pressed={filter===f.value} onClick={() => setFilter(f.value)}><span className="filter-disc"><Icon name={f.icon} size={21}/></span>{f.label}</button>)}</div>
    </PagePanel>
    <section className="stack-sm"><div className="section-title"><h2>{mine ? "Daftar aktivitas" : "Papan titipan"}</h2><span className="count-chip">{shown?.length ?? "…"} {mine ? "titipan" : "terbuka"}</span></div>
      <Alert text={err || list?.error}/>
      {!list && <p className="hint" role="status">Memuat titipan…</p>}
      {shown?.length === 0 && <div className="empty"><Icon name="bag" size={28}/><h3>{mine ? "Belum ada aktivitas di sini" : "Belum ada titipan di sini"}</h3><p>{mine ? "Pasang titipan atau ambil titipan teman dari papan." : "Mulai papan ini dengan titipanmu sendiri."}</p><Link className="textlink" href="/pasang">Pasang titipan <Icon name="arrow" size={16}/></Link></div>}
      {!!shown?.length && <div className="job-grid">{shown.map(j => <article className="card job" key={j.id}>
        <div className="job-top"><span className="job-icon"><Icon name={j.kind==="cetak"?"print":"bag"} size={19}/></span><span className="job-badge">{mine ? labels[j.state] : `#${j.id}`}</span></div>
        <div><p className="kind-label">{j.kind==="cetak"?"Titip cetak":"Titipan umum"}</p><h3>{j.summary}</h3></div>
        <div className="meta"><span><Icon name="pin" size={14}/>{j.area}</span><span><Icon name="clock" size={14}/>{date(j.deadline)}</span></div>
        <div className="job-foot"><div className="kicker">TAWARAN AWAL</div><strong>{rupiah(j.tip)}</strong><div className="small">{j.owner===user?"Titipanmu":`Dari ${j.ownerName || nick(j.owner)}`}</div></div>
        {j.roomId ? <Link className="job-action" href={`/ruang/${j.roomId}`}>Buka percakapan <Icon name="chat" size={15}/></Link> : j.owner!==user && <button className="job-action" disabled={!!busy} onClick={() => claim(j)}>{busy===j.id ? "Mengambil…" : "Klaim & mulai chat"}<Icon name="arrow" size={15}/></button>}</article>)}</div>}
    </section></main>;
}

"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, reason } from "@/lib/api";
import { Alert } from "@/components/Shell";
import { Icon } from "@/components/Icons";
import { PagePanel } from "@/components/PagePanel";

export default function Page() {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [kind, setKind] = useState("cetak");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr("");
    try {
      await api("/jobs", "POST", { kind, summary: f.get("summary"), area: f.get("area"), deadline: new Date(String(f.get("deadline"))).toISOString(), tip: Number(f.get("tip")) });
      router.push("/aktivitas");
    } catch (e) { setErr(reason(e)); setBusy(false); }
  }
  return <main className="main stack"><PagePanel eyebrow="PAPAN MAHASISWA" title="Pasang titipan" description="Tulis kebutuhanmu supaya teman yang searah bisa membantu." icon="plus"/>
    <form className="card form" onSubmit={submit}><label>Jenis titipan<select value={kind} onChange={e=>setKind(e.target.value)}><option value="cetak">Titip cetak</option><option value="umum">Titipan umum</option></select></label>
      <label>Ringkasan<textarea name="summary" placeholder={kind==="cetak"?"Apa yang perlu dicetak dan diambil?":"Apa yang perlu dibantu?"} required maxLength={500}/></label>
      <label>Area atau lokasi<input name="area" placeholder="Toko, gedung, atau titik temu" required maxLength={160}/></label>
      <label>Tenggat<input type="datetime-local" name="deadline" required/><small>Mengikuti waktu lokal perangkatmu.</small></label>
      <label>Tawaran tip awal (Rp)<input type="number" step="1" min="0" max="9007199254740991" name="tip" inputMode="numeric" placeholder="Isi nominal sendiri" required/><small>Tip jasa dapat dinegosiasikan lewat chat.</small></label>
      {kind==="cetak" && <p className="note">Biaya cetak kamu bayar langsung ke toko. Tip jasa dibayarkan langsung ke pelaksana saat selesai.</p>}
      <Alert text={err}/><button disabled={busy} className="primary">{busy ? "Memasang…" : "Pasang ke papan"}<Icon name="arrow"/></button></form></main>;
}

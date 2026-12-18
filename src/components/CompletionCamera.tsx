"use client";

import { useEffect, useRef, useState } from "react";
import { api, reason } from "@/lib/api";
import { Alert } from "./Shell";

type Capture = { blob: Blob; latitude: string; longitude: string; capturedAt: string; preview: string };
const stop = (stream: MediaStream | null) => stream?.getTracks().forEach(track => track.stop());

export function CompletionCamera({ roomId, close, saved }: { roomId: number; close: () => void; saved: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null), alive = useRef(false);
  const [phase, setPhase] = useState<"intro" | "opening" | "live" | "locating" | "preview" | "sending">("intro");
  const [capture, setCapture] = useState<Capture>(), [error, setError] = useState("");
  useEffect(() => {
    alive.current = true;
    const el = dialog.current!;
    el.showModal();
    return () => { alive.current = false; stop(stream.current); el.close(); };
  }, []);
  useEffect(() => () => { if (capture) URL.revokeObjectURL(capture.preview); }, [capture]);

  async function start() {
    setError(""); setPhase("opening");
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
        throw Error("Kamera memerlukan HTTPS atau localhost dan browser dengan dukungan kamera.");
      const media = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } });
      if (!alive.current) { stop(media); return; }
      stream.current = media;
      video.current!.srcObject = media;
      await video.current!.play();
      if (alive.current) { setCapture(undefined); setPhase("live"); }
    } catch (e) {
      stop(stream.current); stream.current = null;
      if (alive.current) {
        setError(e instanceof DOMException ? "Kamera tidak dapat dibuka. Periksa izin kamera, tutup aplikasi yang memakainya, lalu coba lagi." : reason(e));
        setPhase(capture ? "preview" : "intro");
      }
    }
  }

  async function take() {
    setError(""); setPhase("locating");
    try {
      if (!navigator.geolocation) throw Error("Browser ini tidak mendukung lokasi. Gunakan browser dengan izin lokasi.");
      const { coords } = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, () => reject(Error("Lokasi belum tersedia. Periksa izin lokasi dan GPS, lalu coba ambil foto lagi.")),
          { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }));
      if (!alive.current) return;
      const source = video.current!, w = source.videoWidth, h = source.videoHeight;
      if (!w || !h || source.readyState < 2 || !stream.current?.active) throw Error("Gambar kamera belum tersedia. Buka kembali kamera.");
      const canvas = document.createElement("canvas"), ratio = Math.min(1, 1440 / Math.max(w, h));
      canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw Error("Browser tidak dapat membaca gambar kamera.");
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      const capturedAt = new Date().toISOString();
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(Error("Foto gagal dibuat.")), "image/jpeg", 0.86));
      if (!alive.current) return;
      stop(stream.current); stream.current = null;
      setCapture({ blob, preview: URL.createObjectURL(blob), latitude: coords.latitude.toFixed(4), longitude: coords.longitude.toFixed(4), capturedAt });
      setPhase("preview");
    } catch (e) {
      if (alive.current) {
        setError(reason(e));
        setPhase(stream.current?.active ? "live" : "intro");
      }
    }
  }

  async function send() {
    if (!capture) return;
    setPhase("sending"); setError("");
    const data = new FormData();
    data.set("photo", capture.blob, "serah-terima.jpg");
    data.set("capturedAt", capture.capturedAt); data.set("latitude", capture.latitude); data.set("longitude", capture.longitude);
    try { await api(`/rooms/${roomId}/complete`, "POST", data); if (alive.current) saved(); }
    catch (e) { if (alive.current) { setError(`${reason(e)} Bukti belum terkonfirmasi. Coba kirim ulang.`); setPhase("preview"); } }
  }

  return <dialog ref={dialog} className="camera-sheet" aria-labelledby="camera-title" onCancel={e => { e.preventDefault(); if (phase !== "sending") close(); }}>
    <div className="stack-sm"><div className="kicker">SERAH TERIMA PRIVAT</div><h2 id="camera-title">Foto penyelesaian</h2>
      <p>Foto titipan di titik serah terima, tanpa perlu memotret wajah. Saat kamu mengambil foto, lokasi diminta sekali untuk stempel lokasi dan waktu. Hanya kamu dan penitip yang dapat melihat bukti.</p>
      <video ref={video} hidden={phase !== "live" && phase !== "locating"} playsInline muted aria-label="Kamera serah terima"/>
      {capture && (phase === "preview" || phase === "sending") && <figure><img src={capture.preview} alt="Pratinjau foto serah terima"/><figcaption>{capture.capturedAt.slice(0,19).replace("T"," ")} UTC<br/>Lokasi: {capture.latitude}, {capture.longitude}</figcaption></figure>}
      <Alert text={error}/>
      {phase === "intro" && <button className="primary" onClick={start}>Buka kamera</button>}
      {phase === "opening" && <p role="status">Menunggu kamera…</p>}
      {phase === "live" && <button className="primary" onClick={take}>Ambil foto dengan lokasi</button>}
      {phase === "locating" && <p role="status">Mengambil lokasi untuk foto ini…</p>}
      {phase === "preview" && <><p className="hint">Setelah bukti tersimpan, titipan selesai dan foto terkirim ke chat. Ini bukan bukti pembayaran tip.</p>
        <button className="primary" onClick={send}>Kirim bukti & selesaikan</button><button className="secondary" onClick={start}>Ambil ulang</button></>}
      {phase === "sending" && <p role="status">Mengirim bukti…</p>}
      <button className="quiet" disabled={phase === "sending"} onClick={close}>Batal</button>
    </div></dialog>;
}

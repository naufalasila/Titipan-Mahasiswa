"use client";

import { useEffect, useState } from "react";

export type Kind = "cetak" | "umum";
export interface Account { user:string; name:string; role:string; avatar?:string }
export interface MemberProfile extends Account {
  method: "email" | "google" | "facebook" | "github";
  email?: string;
  canChangePassword: boolean;
}
export type State = "terbuka" | "kedaluwarsa" | "negosiasi" | "dikerjakan" | "serah_terima" | "selesai";
export interface Job {
  id: number; owner: string; ownerName?:string; runnerName?:string; kind: Kind; summary: string; area: string;
  deadline: string; tip: number; state: State; roomId: number; runner: string;
  completionId?: number; completedAt?: string;
}
export interface Room extends Job {
  revision: number; details: string; finalTip: number | null;
  proposer: string; ownerOK: boolean; runnerOK: boolean;
}
export const isHandoverState = (state: State) => state === "dikerjakan" || state === "serah_terima";
export const canCompleteRoom = (room: Room, user: string) =>
  room.runner === user && room.owner !== user && room.ownerOK && room.runnerOK && isHandoverState(room.state);
export interface Message { id: number; sender: string; body: string; hasProof: boolean; createdAt: string; capturedAt?: string; latitude?: number; longitude?: number }
export const labels: Record<State, string> = {
  terbuka: "Terbuka", kedaluwarsa: "Lewat tenggat", negosiasi: "Negosiasi",
  dikerjakan: "Dikerjakan", serah_terima: "Serah terima", selesai: "Selesai",
};
export const nick = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);
export const rupiah = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
export const date = (d: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
export const reason = (e: unknown) => e instanceof Error ? e.message : "Permintaan gagal.";
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T>(url: string, method: "GET" | "POST" | "DELETE" = "GET", data?: object, signal?: AbortSignal): Promise<T> {
  const file = data instanceof Blob, form = data instanceof FormData;
  const res = await fetch(`/api${url}`, {
    method, signal, cache: "no-store", credentials: "same-origin",
    headers: method === "GET" ? {} : { "X-Titipan-Request": "1", ...(form ? {} : {"Content-Type": file ? data.type : "application/json"}) },
    body: data === undefined ? undefined : file || form ? data : JSON.stringify(data),
  });
  if (!res.ok) {
    const detail = res.headers.get("content-type")?.includes("application/json") ? await res.json() : null;
    if (res.status === 401 && url !== "/login") window.dispatchEvent(new Event("titipan:keluar"));
    throw new ApiError(res.status, detail?.error ?? `Server tidak dapat melayani permintaan (${res.status}).`);
  }
  if (res.status === 204 || res.headers.get("content-type")?.includes("application/json") !== true) return undefined as T;
  return res.json();
}

export function useLive<T>(url: string, interval: number, version = 0, keepOnDisconnect = false) {
  const [last, setLast] = useState<{ url: string; value?: T; error?: string; denied?: boolean }>();
  useEffect(() => {
    const control = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const update = async () => {
      try {
        const value = await api<T>(url, "GET", undefined, control.signal);
        if (!control.signal.aborted) setLast({ url, value });
      } catch (e) {
        const denied = e instanceof ApiError && [401, 403, 404].includes(e.status);
        if (!control.signal.aborted) setLast(prev => ({ url, error: reason(e), denied, value: keepOnDisconnect && !denied && prev?.url === url ? prev.value : undefined }));
      } finally {
        if (!control.signal.aborted) timer = setTimeout(update, interval);
      }
    };
    void update();
    return () => { control.abort(); clearTimeout(timer); };
  }, [url, interval, version, keepOnDisconnect]);
  return last?.url === url ? last : undefined;
}

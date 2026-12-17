import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/AdminShell";
import "./admin.css";

export const metadata: Metadata = { title: "Administrasi · Titipan Kampus" };
export const dynamic = "force-dynamic";
export default function Layout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}

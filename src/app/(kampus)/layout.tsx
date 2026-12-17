import type { ReactNode } from "react";
import { Shell } from "@/components/Shell";

export default function KampusLayout({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>;
}

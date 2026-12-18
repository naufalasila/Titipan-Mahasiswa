import { NextResponse, type NextRequest } from "next/server";
import { apiOrigin } from "@/lib/server-config";
import { adminDestination, adminLogin } from "@/lib/admin-nav";
import type { Account } from "@/lib/api";

export async function proxy(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  const adminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const token = req.cookies.get("titipan_session")?.value;
  let account: Account | undefined;
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    const res = await fetch(`${apiOrigin}/api/me`, {
      headers: { cookie: `titipan_session=${token}` }, cache: "no-store",
    });
    if (!res.ok) return new NextResponse("Sesi tidak dapat diperiksa. Coba muat ulang.", {status:503, headers:{"Cache-Control":"private, no-store"}});
    account = await res.json();
  }
  let target: string | undefined;
  if (adminPage && !account?.user) target = adminLogin(pathname);
  else if (adminPage && account?.role !== "admin") target = "/";
  else if (!adminPage && account?.role === "admin")
    target = adminDestination(pathname === "/masuk" ? searchParams.get("next") : null);
  const response = target ? NextResponse.redirect(new URL(target, req.url)) : NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/", "/masuk", "/daftar", "/aktivitas", "/pasang", "/profile", "/ruang/:path*", "/admin/:path*"] };

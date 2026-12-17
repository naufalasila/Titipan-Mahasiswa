export const adminLinks = [
  { href: "/admin", label: "Ringkasan", icon: "board" },
  { href: "/admin/user", label: "Pengguna", icon: "users" },
  { href: "/admin/titipan/aktif", label: "Titipan aktif", icon: "bag" },
  { href: "/admin/titipan/selesai", label: "Titipan selesai", icon: "check" },
  { href: "/admin/klaim/batal", label: "Pembatalan klaim", icon: "undo" },
] as const;

export function adminDestination(path: unknown) {
  return adminLinks.find(link => link.href === path)?.href ?? "/admin";
}

export function adminLogin(path: string) {
  const next = adminDestination(path);
  return next === "/admin" ? "/masuk" : `/masuk?next=${encodeURIComponent(next)}`;
}

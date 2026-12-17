"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { Icon } from "./Icons";
import styles from "./BottomNav.module.css";

const links = [
  { href: "/", label: "Papan", icon: "board" },
  { href: "/pasang", label: "Pasang", icon: "plus" },
  { href: "/aktivitas", label: "Aktivitas", icon: "bag" },
] as const;

export function BottomNav({ path }: { path: string }) {
  const index = links.findIndex(link => link.href === path);
  const current = links[index];
  const position = { "--tk-nav-target": (index + 0.5) / links.length } as CSSProperties;

  return (
    <nav aria-label="Navigasi utama" className={styles.nav} style={position}>
      <div className={styles.shadow} aria-hidden="true">
        <svg className={styles.surface} width="100%" height="100%" focusable="false">
          <defs>
            <linearGradient id="nav-ice" x2="0" y2="1">
              <stop stopColor="var(--ice-rim)"/><stop offset="1" stopColor="var(--surface)"/>
            </linearGradient>
            <mask id="nav-socket" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
              <rect width="100%" height="100%" fill="white"/>
              {current && <g className={styles.wave}><path className={styles.dip} fill="black" d="M-56 -10H56V0C45 0 41 13 37 34C33 56 21 68 0 68S-33 56-37 34C-41 13-45 0-56 0Z"/></g>}
            </mask>
          </defs>
          <g mask="url(#nav-socket)">
            <svg width="100%" height="100%" viewBox="0 0 390 106" preserveAspectRatio="none">
              <path fill="url(#nav-ice)" d="M0 106V49Q1 1 28 1C74 1 135 31 195 31S316 1 362 1Q389 1 390 49V106Z"/>
            </svg>
          </g>
        </svg>
      </div>
      {current && (
        <div className={styles.carriage} aria-hidden="true">
          <span className={styles.bead}><Icon name={current.icon} size={24}/></span>
        </div>
      )}
      {links.map(({ href, label, icon }) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={styles.link}>
          <span className={styles.icon}><Icon name={icon} size={19}/></span>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

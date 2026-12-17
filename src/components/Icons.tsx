import type { CSSProperties } from "react";

const paths = {
  enter: "M13 4h6v16h-6 M3 12h12 M10 7l5 5-5 5",
  mail: "M3 5h18v14H3z M3 6l9 7 9-7",
  users: "M16 20v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2 M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 4a4 4 0 0 1 0 7 M19 14a5 5 0 0 1 2 4v2",
  check: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6",
  undo: "M8 4 3 9l5 5 M4 9h10a6 6 0 0 1 0 12h-2",
  board: "M3 4h7v7H3z M14 4h7v4h-7z M14 12h7v8h-7z M3 15h7v5H3z",
  plus: "M12 5v14 M5 12h14",
  bag: "M4 8h16l-1 12H5z M8 8V6a4 4 0 0 1 8 0v2",
  arrow: "M4 12h15 M13 6l6 6-6 6",
  back: "M20 12H5 M11 6l-6 6 6 6",
  print: "M7 8V3h10v5 M7 17H4V9h16v8h-3 M7 14h10v7H7z M16 11h1",
  pin: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z M14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0z",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M12 7v5l3 2",
  send: "M3 10 21 3l-6 18-3-7-9-4z M12 14l9-11",
  clip: "m8 13 6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l9-9",
  exit: "M10 4H4v16h6 M9 12h12 M16 7l5 5-5 5",
  chat: "M4 4h16v13H9l-5 4z M8 9h8 M8 12h5",
  chevron: "m7 10 5 5 5-5",
  lock: "M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3",
};
export type IconName = keyof typeof paths;
export function Icon({ name, size = 20, style }: { name: IconName; size?: number; style?: CSSProperties }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={style}><path d={paths[name]} /></svg>;
}
export function Brand() {
  return <div className="brand"><svg aria-hidden="true" width="38" height="38" viewBox="0 0 38 38" fill="none"><circle cx="19" cy="19" r="19" fill="var(--petrol)"/><g stroke="white" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"><path d="m7 16 12-6 12 6-12 6z M12 19v5l7 4 7-4v-5 M30 17v6"/></g></svg><span>Titipan <b>Kampus</b></span></div>;
}

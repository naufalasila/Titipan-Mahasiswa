import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icons";

type Props = { eyebrow: string; title: string; description: string; icon?: IconName; children?: ReactNode };

export function PagePanel({ eyebrow, title, description, icon, children }: Props) {
  return <section className="page-panel">
    <div className="panel-heading">
      {icon && <span className="panel-mark"><Icon name={icon} size={24}/></span>}
      <div><p className="kicker">{eyebrow}</p><h1>{title}</h1></div>
    </div>
    <p className="panel-description">{description}</p>
    {children}
  </section>;
}

// ── Dashboard shell: top bar (brand, ask field, clock, account) + side navigation
import { useEffect, useState } from "react";
import { Building2, ChartColumn, Clock, Eye, Mic, Package, ScrollText, Truck, Warehouse } from "lucide-react";
import { useVoice } from "../voice/engine/controller";
import { VoiceDock } from "../voice/ui/VoiceDock";
import { Face } from "./Face";

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 20000); return () => window.clearInterval(t); }, []);
  return now;
}

export function TopBar() {
  const now = useNow();
  const day = now.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" });
  const time = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  const shift = now.getHours() >= 6 && now.getHours() < 18 ? "Day shift" : "Night shift";
  return (
    <header className="top">
      <div className="brand"><span className="mark"><Package size={17} strokeWidth={2.2} /></span>Relay <span>Orders</span></div>
      <VoiceDock />
      <div className="top-r">
        <span className="it">{day}&nbsp;&nbsp;{time}</span>
        <span className="it"><Clock size={18} />{shift}</span>
        <span className="me"><Face name="Jordan" size={34} /><span><b>Jordan Reyes</b><small>Operations lead</small></span></span>
      </div>
    </header>
  );
}

const SECTIONS = [["Shipments", Truck], ["Carriers", Building2], ["Inventory", Warehouse], ["Reports", ChartColumn]] as const;

export function SideNav({ onLegend }: { onLegend: () => void }) {
  const v = useVoice();
  return (
    <nav className="nav" aria-label="Sections">
      <span className="nav-i on" title="Orders" aria-current="page"><Package size={18} />Orders</span>
      {SECTIONS.map(([label, Icon]) => <span key={label} className="nav-i" title={label} aria-disabled="true"><Icon size={18} />{label}</span>)}
      <div className="nav-h">Record</div>
      <button className="nav-i" title="Audit log" onClick={() => v.setAuditOpen(true)}><ScrollText size={18} />Audit log{v.audit.length ? <span className="n">{v.audit.length}</span> : null}</button>
      <div className="nav-foot">
        <button className="nav-i" title="What you can ask" onClick={() => v.setHelpOpen(true)}><Mic size={18} />What you can ask</button>
        <button className="nav-i" title="Colors and icons" onClick={onLegend}><Eye size={18} />Colors and icons</button>
      </div>
    </nav>
  );
}

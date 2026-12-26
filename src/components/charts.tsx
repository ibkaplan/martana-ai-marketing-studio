export function Bars({ data, color = "#6d4aff", h = 140 }: { data: { label: string; value: number }[]; color?: string; h?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value)); const w = 100 / Math.max(1, data.length);
  return <svg viewBox={`0 0 100 ${h / 2}`} width="100%" height={h} preserveAspectRatio="none" role="img" aria-label="bar chart">
    {data.map((d, i) => { const bh = (d.value / max) * (h / 2 - 10); return <g key={i}><rect x={i * w + w * 0.15} y={h / 2 - 8 - bh} width={w * 0.7} height={bh} rx="1.2" fill={color}><title>{d.label}: {d.value}</title></rect></g>; })}</svg>;
}
export function Labels({ data }: { data: { label: string }[] }) { return <div className="row small mut" style={{ justifyContent: "space-between" }}>{data.map((d, i) => <span key={i}>{d.label}</span>)}</div>; }
export function Empty({ children }: { children: React.ReactNode }) { return <div className="mut" style={{ padding: "18px 4px" }}>{children}</div>; }
export const badge = (s: string) => ({ connected: "b-ok", published: "b-ok", active: "b-ok", ready: "b-ok", scheduled: "", needs_approval: "b-warn", retry: "b-warn", queued: "b-warn", needs_reconnect: "b-err", failed: "b-err", rejected: "b-mut", paused: "b-mut", disconnected: "b-mut", suggested: "" } as Record<string, string>)[s] ?? "";

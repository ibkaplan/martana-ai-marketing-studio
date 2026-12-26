"use client";
import { useRouter } from "next/navigation";
export default function PauseButton({ paused }: { paused: boolean }) {
  const r = useRouter();
  async function toggle() { await fetch("/api/settings", { method: "POST", body: JSON.stringify({ paused: !paused }) }); r.refresh(); }
  return <button className={`btn pause ${paused ? "green" : "red"}`} onClick={toggle}>{paused ? "▶ Resume marketing" : "⏸ Pause all marketing"}</button>;
}

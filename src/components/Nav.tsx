"use client";
import Link from "next/link"; import { usePathname } from "next/navigation";
export const NAV = [["assistant","🤖 AI Assistant"],["accounts","🔗 Connected Accounts"],["businesses","🏢 My Businesses"],["campaigns","🚀 Active Campaigns"],["reels","🎬 Smart Reels"],["library","📚 Content Library"],["calendar","🗓️ Publishing Calendar"],["audience","🎯 Audience Discovery"],["analytics","📈 Growth Analytics"],["reports","📝 Daily Reports"],["budget","💰 Marketing Budget"],["settings","⚙️ Settings"]];
export default function Nav() { const p = usePathname(); return <nav className="nav">{NAV.map(([k, l]) => <Link key={k} href={`/${k}`} className={p === `/${k}` ? "on" : ""}>{l}</Link>)}</nav>; }

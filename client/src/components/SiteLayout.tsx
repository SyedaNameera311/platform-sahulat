import { Link, useLocation } from "wouter";
import { ArrowRight, BriefcaseBusiness, ChevronDown, Menu, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";

export function Mark({ compact = false }: { compact?: boolean }) {
  return <span className={`brand-lockup ${compact ? "brand-compact" : ""}`}><span className="brand-mark"><i /><i /><i /><i /></span><span className="brand-word">sahulat<span className="brand-dot">.</span></span></span>;
}

export function SiteLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: user } = trpc.auth.me.useQuery();
  const logout = trpc.auth.logout.useMutation({ onSuccess: () => window.location.assign("/") });
  const close = () => setMobileOpen(false);
  const nav = <>
    <Link href="/services" onClick={close} className={location.startsWith("/services") ? "nav-link active" : "nav-link"}>Find a service</Link>
    <a href="/#how-it-works" onClick={close} className="nav-link">How it works</a>
    <Link href="/apply" onClick={close} className={location === "/apply" ? "nav-link active" : "nav-link"}>Become a pro</Link>
    {user?.role === "admin" && <Link href="/admin" onClick={close} className="nav-link nav-admin"><ShieldCheck size={15} /> Admin</Link>}
  </>;
  return <div className="site-shell">
    <div className="announcement"><span className="announcement-spark">✳</span> Reliable home help, right around the corner <span className="announcement-divider">·</span> <b>Now in Karachi, Lahore & Islamabad</b></div>
    <header className="site-header">
      <div className="header-inner"><Link href="/" className="brand-link" aria-label="Sahulat home"><Mark /></Link>
        <nav className="desktop-nav">{nav}</nav>
        <div className="header-actions">
          {user ? <><Link href="/dashboard" className="header-dashboard"><BriefcaseBusiness size={16} /> My bookings</Link><div className="user-menu"><span className="user-avatar">{(user.name || "S").slice(0, 1).toUpperCase()}</span><button className="user-name" onClick={() => logout.mutate()} title="Sign out">{user.name?.split(" ")[0] || "Account"}<ChevronDown size={13} /></button></div></> : <button className="sign-in" onClick={() => startLogin()}>Sign in <ArrowRight size={15} /></button>}
          <button className="mobile-menu" aria-label={mobileOpen ? "Close menu" : "Open menu"} onClick={() => setMobileOpen(v => !v)}>{mobileOpen ? <X /> : <Menu />}</button>
        </div>
      </div>
      {mobileOpen && <div className="mobile-nav">{nav}{user && <Link href="/dashboard" onClick={close} className="nav-link">My bookings</Link>}</div>}
    </header>
    <main>{children}</main>
    <footer className="site-footer"><div className="footer-main"><div className="footer-brand"><Mark /><p>Good help, from good people.<br />A little more ease in every day.</p></div><div className="footer-links"><div><b>Explore</b><Link href="/services">All services</Link><a href="/#how-it-works">How it works</a></div><div><b>Work with us</b><Link href="/apply">Become a provider</Link><Link href="/dashboard">Your bookings</Link></div><div><b>We're here</b><a href="mailto:hello@sahulat.example">hello@sahulat.example</a><span>Mon–Sat · 9am–7pm</span></div></div></div><div className="footer-bottom"><span>© 2026 Sahulat Services</span><span>Made for a little more peace of mind <span className="footer-heart">♥</span></span><span>Karachi · Lahore · Islamabad</span></div></footer>
  </div>;
}

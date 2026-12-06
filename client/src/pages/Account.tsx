import { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, BadgeCheck, CalendarDays, Check, Clock3, MapPin, ShieldCheck, Sparkles, Star } from "lucide-react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/SiteLayout";
import { trpc } from "@/lib/trpc";
import { startLogin } from "@/const";
import { money } from "@shared/catalog";

type Status = "pending" | "accepted" | "rejected" | "completed";
const statusLabel: Record<Status, string> = { pending: "Waiting for pro", accepted: "Confirmed", rejected: "Not accepted", completed: "Job complete" };
const dateLabel = (value: string) => { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" }); };

export default function Account() {
  const [tab, setTab] = useState<"customer" | "provider">("customer");
  const { data: user, isLoading: authLoading } = trpc.auth.me.useQuery();
  const utils = trpc.useUtils();
  const { data: bookings, isLoading } = trpc.marketplace.myBookings.useQuery(undefined, { enabled: !!user });
  const { data: application } = trpc.marketplace.myApplication.useQuery(undefined, { enabled: !!user });
  const { data: jobs, isLoading: jobsLoading } = trpc.marketplace.providerBookings.useQuery(undefined, { enabled: application?.status === "approved" });
  const invalidate = async () => { await Promise.all([utils.marketplace.myBookings.invalidate(), utils.marketplace.providerBookings.invalidate()]); };
  const accept = trpc.marketplace.acceptBooking.useMutation({ onSuccess: async () => { toast.success("Booking accepted — the customer will see it as confirmed."); await invalidate(); }, onError: error => toast.error(error.message) });
  const complete = trpc.marketplace.completeBooking.useMutation({ onSuccess: async () => { toast.success("Job marked complete. Record payment with your customer."); await invalidate(); }, onError: error => toast.error(error.message) });
  if (authLoading) return <SiteLayout><div className="loading-state page-section">Checking your account…</div></SiteLayout>;
  if (!user) return <SiteLayout><div className="login-page page-section"><span className="login-page-icon"><ShieldCheck /></span><h1>Your bookings, <em>all in one place.</em></h1><p>Sign in to request services, track confirmations and manage your professional profile.</p><button className="button button-dark" onClick={() => startLogin()}>Sign in with Sahulat <ArrowRight size={16} /></button></div></SiteLayout>;
  const bookingRows = bookings || [];
  const jobRows = jobs || [];
  const activeRows = tab === "customer" ? bookingRows : jobRows;
  const busy = tab === "customer" ? isLoading : jobsLoading;
  return <SiteLayout><section className="dashboard-page page-section"><div className="dashboard-welcome"><div><div className="eyebrow eyebrow-muted">Your Sahulat space</div><h1>Good to see you, <em>{user.name?.split(" ")[0] || "there"}.</em></h1><p>Here’s where every request gets sorted.</p></div><Link href="/services" className="button button-dark">Find a service <ArrowRight size={16} /></Link></div>
    <div className="dashboard-tabs"><button className={tab === "customer" ? "dashboard-tab active" : "dashboard-tab"} onClick={() => setTab("customer")}>My bookings <span>{bookingRows.length}</span></button><button className={tab === "provider" ? "dashboard-tab active" : "dashboard-tab"} onClick={() => setTab("provider")}>Provider workspace {application?.status === "approved" && <span>{jobRows.length}</span>}</button></div>
    {tab === "provider" && (!application || application.status !== "approved") ? <div className="provider-pending-panel"><div className="pending-illustration"><BriefcasePlaceholder /></div><div><div className="status-pill status-pending">{application?.status === "rejected" ? "Needs another look" : application ? "Application under review" : "Not a provider yet"}</div><h2>{application?.status === "rejected" ? "Ready to try again?" : application ? "We’re checking your details." : "Bring your skills to Sahulat."}</h2><p>{application?.status === "rejected" ? "Update your application and tell us a bit more about your experience." : application ? "Once approved, this space becomes your home for customer requests and job updates." : "Apply to become a verified provider. After approval, you can see and manage jobs from here."}</p><Link href="/apply" className="text-link">{application ? "View application" : "Apply to become a provider"} <ArrowRight size={15} /></Link></div></div> : null}
    {tab === "customer" && <div className="dashboard-summary-strip"><div><span>All requests</span><b>{bookingRows.length}</b></div><div><span>In progress</span><b>{bookingRows.filter(b => b.status === "pending" || b.status === "accepted").length}</b></div><div><span>Completed</span><b>{bookingRows.filter(b => b.status === "completed").length}</b></div><div className="summary-strip-note"><ShieldCheck size={17} /><span>Your booking details are private to you and your pro.</span></div></div>}
    {tab === "provider" && application?.status === "approved" && <div className="provider-welcome-strip"><BadgeCheck size={18} /><span><b>Verified provider</b> · Your profile is approved. Respond promptly so customers can plan with confidence.</span></div>}
    {busy ? <div className="loading-state">Loading your {tab === "customer" ? "bookings" : "job requests"}…</div> : activeRows.length ? <div className="booking-list">{activeRows.map((booking: any) => <article className="booking-row-card" key={booking.id}><div className="booking-row-top"><div><span className="booking-ref">{booking.reference}</span><span className={`status-pill status-${booking.status}`}>{statusLabel[booking.status as Status]}</span></div><span className="booking-price">{money(booking.amount)}</span></div><h3>{booking.serviceName}</h3><div className="booking-row-meta"><span><BadgeCheck size={14} /> {booking.providerName}</span><span><CalendarDays size={14} /> {dateLabel(booking.scheduledFor)}</span><span><MapPin size={14} /> {booking.city}</span></div><div className="booking-row-footer"><span className="payment-ledger"><span className={`payment-dot ${booking.paymentStatus}`} /> Cash after service · {booking.paymentStatus === "paid" ? "Paid" : "Due after job"}</span>{tab === "provider" && booking.status === "pending" && <button className="button button-small button-dark" onClick={() => accept.mutate({ id: booking.id })} disabled={accept.isPending}>Accept request <Check size={14} /></button>}{tab === "provider" && booking.status === "accepted" && <button className="button button-small button-outline" onClick={() => complete.mutate({ id: booking.id })} disabled={complete.isPending}>Mark complete <Check size={14} /></button>}{tab === "customer" && booking.status === "pending" && <span className="awaiting-note"><Clock3 size={14} /> Awaiting pro confirmation</span>}</div></article>)}</div> : tab === "provider" && application?.status === "approved" ? <div className="empty-state"><span className="empty-icon"><Sparkles size={22} /></span><h3>No requests yet</h3><p>New booking requests matched to your listed services will appear here.</p></div> : tab === "customer" ? <div className="empty-state"><span className="empty-icon"><CalendarDays size={22} /></span><h3>Your next “all sorted” starts here</h3><p>When you book a service, we’ll keep every confirmation and update in one place.</p><Link href="/services" className="button button-dark">Find a service <ArrowRight size={16} /></Link></div> : null}
  </section></SiteLayout>;
}

function BriefcasePlaceholder() { return <div className="briefcase-placeholder"><Sparkles size={23} /></div>; }

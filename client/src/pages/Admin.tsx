import { useState } from "react";
import { BadgeCheck, BriefcaseBusiness, Check, CircleDollarSign, ClipboardList, Eye, EyeOff, Plus, ShieldCheck, UserRoundCheck, Users, X } from "lucide-react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/SiteLayout";
import { trpc } from "@/lib/trpc";
import { money } from "@shared/catalog";

const tabs = [
  { id: "accounts", label: "Account requests", icon: UserRoundCheck },
  { id: "applications", label: "Provider applications", icon: Users },
  { id: "bookings", label: "Booking requests", icon: ClipboardList },
  { id: "services", label: "Service listings", icon: BriefcaseBusiness },
  { id: "payments", label: "Payments", icon: CircleDollarSign },
] as const;
type Tab = typeof tabs[number]["id"];
const formStart = { title: "", category: "Cleaning", providerUserId: "", city: "Karachi", price: "", duration: "1 hour", description: "" };

export default function Admin() {
  const { data: user, isLoading: authLoading } = trpc.auth.me.useQuery();
  const [tab, setTab] = useState<Tab>("accounts");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(formStart);
  const utils = trpc.useUtils();
  const enabled = user?.role === "admin";
  const accounts = trpc.admin.pendingAccounts.useQuery(undefined, { enabled });
  const applications = trpc.admin.applications.useQuery(undefined, { enabled });
  const bookings = trpc.admin.bookings.useQuery(undefined, { enabled });
  const listings = trpc.admin.listings.useQuery(undefined, { enabled });
  const refresh = async () => Promise.all([
    utils.admin.pendingAccounts.invalidate(), utils.admin.applications.invalidate(), utils.admin.bookings.invalidate(),
    utils.admin.listings.invalidate(), utils.marketplace.listings.invalidate(),
  ]);
  const decideApplication = trpc.admin.reviewApplication.useMutation({
    onSuccess: async (_, input) => { toast.success(input.decision === "approved" ? "Provider approved." : "Application declined."); await refresh(); },
    onError: error => toast.error(error.message),
  });
  const decideAccount = trpc.admin.reviewAccount.useMutation({
    onSuccess: async (_, input) => { toast.success(input.decision === "approved" ? "Account approved; sign-in is now enabled." : "Account request rejected."); await refresh(); },
    onError: error => toast.error(error.message),
  });
  const decideBooking = trpc.admin.reviewBooking.useMutation({
    onSuccess: async (_, input) => { toast.success(`Booking ${input.decision}.`); await refresh(); },
    onError: error => toast.error(error.message),
  });
  const payment = trpc.admin.recordPayment.useMutation({
    onSuccess: async () => { toast.success("Cash payment recorded."); await refresh(); },
    onError: error => toast.error(error.message),
  });
  const toggle = trpc.admin.toggleListing.useMutation({
    onSuccess: async (_, input) => { toast.success(input.active ? "Listing is live." : "Listing hidden from customers."); await refresh(); },
    onError: error => toast.error(error.message),
  });
  const create = trpc.admin.createListing.useMutation({
    onSuccess: async () => { toast.success("Service listing published."); setForm(formStart); setShowForm(false); await refresh(); },
    onError: error => toast.error(error.message),
  });

  if (authLoading) return <SiteLayout><div className="loading-state page-section">Checking admin access…</div></SiteLayout>;
  if (!user || user.role !== "admin") return <SiteLayout><div className="access-denied page-section"><span className="login-page-icon"><ShieldCheck /></span><div className="eyebrow eyebrow-muted">Restricted area</div><h1>Admin access <em>only.</em></h1><p>This dashboard is limited to authorized Sahulat administrators. Your account does not have the required role.</p></div></SiteLayout>;

  const appRows = applications.data || [];
  const accountRows = accounts.data || [];
  const bookingRows = bookings.data || [];
  const listingRows = listings.data || [];
  const approvedProviders = appRows.filter(item => item.status === "approved");
  const pendingApps = appRows.filter(item => item.status === "pending").length;
  const pendingBookings = bookingRows.filter(item => item.status === "pending").length;
  const duePayments = bookingRows.filter(item => item.paymentStatus === "due" && item.status === "completed").length;
  const loading = tab === "accounts" ? accounts.isLoading : tab === "applications" ? applications.isLoading : tab === "services" ? listings.isLoading : bookings.isLoading;
  const total = tab === "accounts" ? accountRows.length : tab === "applications" ? appRows.length : tab === "services" ? listingRows.length : bookingRows.length;

  return <SiteLayout><div className="admin-layout">
    <aside className="admin-sidebar">
      <div className="admin-title"><span className="admin-title-icon"><ShieldCheck size={19} /></span><div><b>Sahulat desk</b><small>Operations console</small></div></div>
      <div className="admin-sidebar-label">WORKSPACE</div>
      {tabs.map(item => {
        const Icon = item.icon;
        const count = item.id === "accounts" ? accountRows.length : item.id === "applications" ? pendingApps : item.id === "bookings" ? pendingBookings : item.id === "payments" ? duePayments : 0;
        return <button key={item.id} onClick={() => setTab(item.id)} className={tab === item.id ? "admin-nav-item active" : "admin-nav-item"}><Icon size={17} /><span>{item.label}</span>{count > 0 && <b>{count}</b>}</button>;
      })}
      <div className="admin-sidebar-bottom"><div className="admin-avatar">{(user.name || "A").slice(0, 1).toUpperCase()}</div><div><b>{user.name || "Administrator"}</b><small>Administrator</small></div><BadgeCheck size={16} className="verified-icon" /></div>
    </aside>
    <main className="admin-main">
      <div className="admin-page-head"><div><div className="eyebrow eyebrow-muted">Operations · {new Date().toLocaleDateString("en-PK", { weekday: "long", day: "numeric", month: "long" })}</div><h1>{tab === "accounts" ? "Account requests" : tab === "applications" ? "Provider applications" : tab === "bookings" ? "Booking requests" : tab === "services" ? "Service listings" : "Payment records"}</h1><p>{tab === "accounts" ? "Approve or reject user and provider access before sign-in." : tab === "applications" ? "Review every new professional before their profile goes live." : tab === "bookings" ? "Review every customer job before providers can proceed." : tab === "services" ? "Control which services customers can discover and book." : "Review payment methods and update cash settlement records."}</p></div>{tab === "services" && <button className="button button-dark" onClick={() => setShowForm(value => !value)}>{showForm ? <X size={16} /> : <Plus size={16} />}{showForm ? "Close form" : "Add service"}</button>}</div>
      <div className="admin-stats"><div><span>Provider applications</span><b>{appRows.length}</b><small><i className="stat-dot saffron" /> {pendingApps} awaiting decision</small></div><div><span>All bookings</span><b>{bookingRows.length}</b><small><i className="stat-dot green" /> {pendingBookings} need a response</small></div><div><span>Live services</span><b>{listingRows.filter(item => item.active).length + 8}</b><small><i className="stat-dot green" /> Ready for customers</small></div><div><span>Payments to review</span><b>{duePayments}</b><small><i className="stat-dot blue" /> Cash due after completion</small></div></div>
      {showForm && tab === "services" && <form className="admin-create-form" onSubmit={event => { event.preventDefault(); create.mutate({ ...form, price: Number(form.price), providerUserId: Number(form.providerUserId) }); }}>
        <div className="create-form-heading"><span className="apply-card-icon"><Plus size={18} /></span><div><h2>Add a service listing</h2><p>Choose an approved provider so job requests are routed to their account.</p></div></div>
        <div className="form-three-col">
          <label className="field-label">Service name<input className="form-input" required minLength={2} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} placeholder="e.g. Washing machine repair" /></label>
          <label className="field-label">Category<select className="form-input" value={form.category} onChange={event => setForm({ ...form, category: event.target.value })}>{["Cleaning", "Plumbing", "Electrical", "AC repair", "Beauty", "Painting", "Appliance repair", "Carpentry", "Home maintenance", "Other"].map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="field-label">Approved provider<select className="form-input" required value={form.providerUserId} onChange={event => setForm({ ...form, providerUserId: event.target.value })}><option value="">Select a verified provider</option>{approvedProviders.map(provider => <option key={provider.userId} value={provider.userId}>{provider.name} · {provider.category} · {provider.city}</option>)}</select></label>
          <label className="field-label">City<select className="form-input" value={form.city} onChange={event => setForm({ ...form, city: event.target.value })}><option>Karachi</option><option>Lahore</option><option>Islamabad</option></select></label>
          <label className="field-label">Price in PKR<input className="form-input" type="number" required min="200" step="100" value={form.price} onChange={event => setForm({ ...form, price: event.target.value })} placeholder="2500" /></label>
          <label className="field-label">Typical duration<input className="form-input" required value={form.duration} onChange={event => setForm({ ...form, duration: event.target.value })} placeholder="1–2 hours" /></label>
        </div>
        {!approvedProviders.length && <div className="rejected-note">Approve at least one provider application before publishing a provider-assigned listing.</div>}
        <label className="field-label">Short description<textarea className="form-input form-textarea" required minLength={10} maxLength={2000} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} placeholder="What the service includes…" /></label>
        <button className="button button-dark" disabled={create.isPending || !approvedProviders.length}>{create.isPending ? "Publishing…" : "Publish service"}<Check size={15} /></button>
      </form>}
      <div className="admin-table-wrap"><div className="admin-table-head"><div><h2>{tab === "accounts" ? "Pending accounts" : tab === "applications" ? "Applications" : tab === "bookings" ? "All requests" : tab === "services" ? "All listings" : "Payment ledger"}</h2><span>{total} records · newest first</span></div><span className="admin-updated"><span className="live-dot" /> Live data</span></div>
        {loading ? <div className="loading-state">Loading records…</div> : tab === "accounts" ? <div className="admin-record-list">{accountRows.length ? accountRows.map(item => <article className="admin-record" key={item.id}><div className="admin-person"><span className="provider-avatar">{item.name.slice(0, 1).toUpperCase()}</span><div><b>{item.name}</b><small>{item.email}</small></div></div><div className="admin-record-detail"><b>{item.role === "provider" ? "Provider account" : "User account"}</b><span>Requested {new Date(item.createdAt).toLocaleString()}</span></div><span className="status-pill status-pending">Pending approval</span><div className="admin-row-actions"><button className="button button-small button-approve" onClick={() => decideAccount.mutate({ id: item.id, decision: "approved" })}><Check size={14} /> Approve</button><button className="button button-small button-reject" onClick={() => decideAccount.mutate({ id: item.id, decision: "rejected" })}><X size={14} /> Reject</button></div></article>) : <div className="admin-empty">No user or provider accounts are awaiting approval.</div>}</div>
        : tab === "applications" ? <div className="admin-record-list">{appRows.length ? appRows.map(item => <article className="admin-record" key={item.id}><div className="admin-person"><span className="provider-avatar">{item.name.slice(0, 1)}</span><div><b>{item.name}</b><small>{item.email} · {item.phone}</small></div></div><div className="admin-record-detail"><b>{item.category}</b><span>{item.city} · {item.experience}</span><p>{item.about}</p><small>Submitted {new Date(item.createdAt).toLocaleDateString()}</small></div><span className={`status-pill status-${item.status}`}>{item.status}</span><div className="admin-row-actions">{item.status === "pending" ? <><button className="button button-small button-approve" onClick={() => decideApplication.mutate({ id: item.id, decision: "approved" })}><Check size={14} /> Approve</button><button className="button button-small button-reject" onClick={() => decideApplication.mutate({ id: item.id, decision: "rejected" })}><X size={14} /> Reject</button></> : <span className="muted-small">Decision recorded</span>}</div></article>) : <div className="admin-empty">No applications yet. New provider profiles will appear here.</div>}</div>
        : tab === "bookings" ? <div className="admin-record-list">{bookingRows.length ? bookingRows.map(item => <article className="admin-record booking-admin-row" key={item.id}><div className="admin-person"><span className="provider-avatar avatar-blue">{item.reference.slice(-1)}</span><div><b>{item.reference}</b><small>Customer #{item.userId} · {item.city}</small></div></div><div className="admin-record-detail"><b>{item.serviceName}</b><span>{item.providerName} · {new Date(item.scheduledFor).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</span><p>{item.address}</p></div><b className="admin-price">{money(item.amount)}</b><span className={`status-pill status-${item.status}`}>{item.status}</span><div className="admin-row-actions">{item.status === "pending" ? <><button className="button button-small button-approve" onClick={() => decideBooking.mutate({ id: item.id, decision: "accepted" })}><Check size={14} /> Accept</button><button className="button button-small button-reject" onClick={() => decideBooking.mutate({ id: item.id, decision: "rejected" })}><X size={14} /> Reject</button></> : <span className="muted-small">{item.status === "completed" ? "Job complete" : "Decision recorded"}</span>}</div></article>) : <div className="admin-empty">No booking requests yet.</div>}</div>
        : tab === "services" ? <div className="admin-record-list">{listingRows.length ? listingRows.map(item => <article className="admin-record listing-admin-row" key={item.id}><div className="service-initial">✳</div><div className="admin-record-detail"><b>{item.title}</b><span>{item.category} · {item.provider} · {item.city}</span><p>{item.description}</p></div><b className="admin-price">{money(item.price)}</b><span className={`status-pill ${item.active ? "status-approved" : "status-rejected"}`}>{item.active ? "Live" : "Hidden"}</span><button className={item.active ? "button button-small button-outline" : "button button-small button-approve"} onClick={() => toggle.mutate({ id: item.id, active: !item.active })}>{item.active ? <><EyeOff size={14} /> Hide</> : <><Eye size={14} /> Publish</>}</button></article>) : <div className="admin-empty">No custom listings yet. The starter catalogue remains available to customers.</div>}</div>
        : <div className="admin-record-list">{bookingRows.length ? bookingRows.map(item => <article className="admin-record payment-admin-row" key={item.id}><div className="payment-ledger-icon"><CircleDollarSign size={18} /></div><div className="admin-record-detail"><b>{item.serviceName}</b><span>{item.reference} · Cash after service</span><p>{item.providerName} · Job status: {item.status}</p></div><b className="admin-price">{money(item.amount)}</b><span className={`payment-status-label ${item.paymentStatus}`}>{item.paymentStatus === "paid" ? "Paid" : item.paymentStatus === "refunded" ? "Refunded" : "Due"}</span>{item.paymentStatus === "due" && item.status === "completed" ? <button className="button button-small button-approve" onClick={() => payment.mutate({ id: item.id, status: "paid" })}><Check size={14} /> Record paid</button> : <span className="muted-small">{item.status === "completed" ? "Settled" : "Awaiting completion"}</span>}</article>) : <div className="admin-empty">Payment records will appear as customers make bookings.</div>}</div>}
      </div>
      <div className="admin-footnote"><ShieldCheck size={15} /> Admin actions are protected by server-side role checks. Online checkout is not enabled; cash-after-service is the current payment method.</div>
    </main>
  </div></SiteLayout>;
}

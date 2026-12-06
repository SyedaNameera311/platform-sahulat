import { ArrowUpRight, Clock3, MapPin, Star, BadgeCheck } from "lucide-react";
import { Link } from "wouter";
import type { ServiceItem } from "@shared/catalog";
import { money } from "@shared/catalog";

type Listing = Partial<ServiceItem> & { id?: number | string; serviceKey?: string; active?: boolean };
export function serviceKeyOf(item: Listing) { return item.serviceKey || String(item.id || ""); }

export function ServiceCard({ item }: { item: Listing }) {
  const photoId = item.image || "photo-1581578731548-c64695cc6952";
  const key = serviceKeyOf(item);
  return <article className="service-card">
    <Link href={`/book/${key}`} className="service-photo" aria-label={`Book ${item.title}`}>
      <img src={`https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=780&q=82`} alt="" loading="lazy" />
      <span className="service-category">{item.category}</span><span className="photo-arrow"><ArrowUpRight size={18} /></span>
    </Link>
    <div className="service-card-body"><div className="service-card-title"><Link href={`/book/${key}`}><h3>{item.title}</h3></Link><span className="rating"><Star size={14} fill="currentColor" /> {item.rating || "5.0"} <small>({item.reviews || 0})</small></span></div>
      <div className="provider-line"><span className="mini-avatar">{(item.provider || "S").slice(0, 1)}</span><span>{item.provider || "Verified pro"}</span><BadgeCheck size={14} className="verified-icon" /><span className="dot-sep">·</span><MapPin size={13} /><span>{item.city || "Karachi"}</span></div>
      <div className="service-card-bottom"><span className="service-duration"><Clock3 size={14} /> {item.duration || "1–2 hours"}</span><span className="service-price">{money(Number(item.price || 0))}<small> / job</small></span></div>
    </div>
  </article>;
}

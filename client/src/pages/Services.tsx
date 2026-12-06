import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { SiteLayout } from "@/components/SiteLayout";
import { ServiceCard } from "@/components/ServiceCard";
import { trpc } from "@/lib/trpc";
import { starterServices } from "@shared/catalog";

export default function Services() {
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const [query, setQuery] = useState(params.get("q") || "");
  const [city, setCity] = useState(params.get("city") || "All cities");
  const [category, setCategory] = useState(params.get("category") || "All services");
  const { data, isLoading } = trpc.marketplace.listings.useQuery();
  const items = data?.length ? data : starterServices;
  const categories = ["All services", ...Array.from(new Set(items.map((item: any) => item.category)))];
  const visible = useMemo(() => items.filter((item: any) => {
    const matchQuery = !query || `${item.title} ${item.category} ${item.provider}`.toLowerCase().includes(query.toLowerCase());
    const matchCity = city === "All cities" || item.city === city;
    const matchCategory = category === "All services" || item.category === category;
    return matchQuery && matchCity && matchCategory;
  }), [items, query, city, category]);
  return <SiteLayout>
    <section className="listing-hero"><div className="listing-hero-inner"><div className="eyebrow"><Sparkles size={14} /> Your neighbourhood, handled</div><h1>Find the right person<br />for the <em>job at hand.</em></h1><p>Meet vetted local professionals, compare clear prices and book on your schedule.</p><form className="listing-search" onSubmit={e => { e.preventDefault(); setLocation(`/services?q=${encodeURIComponent(query)}&city=${encodeURIComponent(city)}`); }}><label><Search size={18} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="What needs doing?" /></label><select value={city} onChange={e => setCity(e.target.value)}><option>All cities</option><option>Karachi</option><option>Lahore</option><option>Islamabad</option></select><button className="button button-dark">Search <ArrowRight size={16} /></button></form></div></section>
    <section className="listing-content page-section"><div className="listing-toolbar"><div><span className="result-count">{visible.length} trusted pros</span><span className="result-note"> {city === "All cities" ? "across your city" : `in ${city}`}</span></div><div className="toolbar-actions"><SlidersHorizontal size={16} /><span>Filter by</span><select value={category} onChange={e => setCategory(e.target.value)}>{categories.map((name: string) => <option key={name}>{name}</option>)}</select></div></div>
      {isLoading ? <div className="loading-state">Finding the right people for the job…</div> : visible.length ? <div className="service-grid listing-grid">{visible.map((item: any) => <ServiceCard key={item.serviceKey || item.id} item={item} />)}</div> : <div className="empty-state"><span className="empty-icon"><Search size={22} /></span><h3>No exact match just yet</h3><p>Try another service or city. We’re adding good people all the time.</p><button className="button button-outline" onClick={() => { setQuery(""); setCity("All cities"); setCategory("All services"); }}>Clear filters</button></div>}
    </section>
    <section className="listing-note"><div className="listing-note-mark"><Sparkles size={20} /></div><div><b>Not sure who to choose?</b><p>Every Sahulat professional is reviewed before joining. Start with ratings, then pick someone whose schedule works for you.</p></div></section>
  </SiteLayout>;
}

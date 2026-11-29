import { useState } from "react";
import type { DrinkCustomisation, MenuItem, RecommendationResponse } from "../../shared/types.ts";
interface RecommendationsScreenProps {
  mode: "recommendations" | "menu";
  recommendationData: RecommendationResponse | null;
  menuItems: MenuItem[];
  isLoading: boolean;
  error: string | null;
  onSelectProduct: (item: MenuItem, suggestedCustomisation?: DrinkCustomisation) => void;
  onViewAr: (item: MenuItem) => void;
  onOpenBarista: () => void;
}
export function RecommendationsScreen({ mode, recommendationData, menuItems, isLoading, error, onSelectProduct, onViewAr, onOpenBarista }: RecommendationsScreenProps) {
  const [category, setCategory] = useState("All");
  const isAiMode = mode === "recommendations" && recommendationData !== null;
  const records = isAiMode ? recommendationData.recommendations.map(r => ({ item: r.menuItem, reason: r.reason, suggested: r.suggestedCustomisation })) : menuItems.map(item => ({ item, reason: item.shortTagline, suggested: undefined }));
  const shown = records.filter(({ item }) => category === "All" || (category === "Food" ? item.category === "bakery" || item.temperature === "room" : item.temperature === category.toLowerCase()));
  return <div className="screen-content menu-screen">
    <div><p className="eyebrow">Third Wave Coffee · Demo menu</p><h1 className="display-heading">{isAiMode ? "Your perfect picks" : "Something for every mood."}</h1><p className="body-muted menu-intro">{isAiMode ? recommendationData.summary : "Discover your next favourite. Explore it in 3D, then see it on your table."}</p></div>
    {isAiMode && recommendationData.fallbackNotice && <div className="status-banner info">{recommendationData.fallbackNotice}</div>}
    <div className="menu-filters" aria-label="Menu categories">{["All", "Hot", "Cold", "Food"].map(c => <button key={c} type="button" className={`chip ${c === category ? "active" : ""}`} aria-pressed={c === category} onClick={() => setCategory(c)}>{c}</button>)}</div>
    {error && <div role="alert" className="status-banner error">{error}</div>}
    {isLoading && <div role="status" className="card">Finding your favourites…</div>}
    {!isLoading && !error && shown.length === 0 && <div className="card"><p className="body-muted">No available products in this category yet. Try another category.</p></div>}
    <div className="menu-list">{shown.map(({ item, reason, suggested }) => <article key={item.id} className="menu-product-card">
      <button type="button" className="product-photo-button" onClick={() => onSelectProduct(item, suggested)} aria-label={`View ${item.name} details`}><img src={item.imagePath} alt={item.name} loading="lazy" width="240" height="240" /></button>
      <div className="menu-product-copy"><span className="eyebrow">{item.temperature === "room" ? "Food" : item.temperature === "cold" ? "Cold" : "Hot"}</span><h2 className="section-heading">{item.name}</h2><p className="body-muted">{reason}</p><strong className="price-tag">₹{item.priceInr}</strong></div>
      <div className="menu-product-actions"><button type="button" className="btn-primary" onClick={() => onViewAr(item)}>View in AR <span aria-hidden="true">↗</span></button><button type="button" className="btn-secondary" onClick={() => onSelectProduct(item, suggested)}>Add to Order</button></div>
    </article>)}</div>
    <p className="data-disclosure">Menu prices are demo data. Orders are simulated.</p>
    <button type="button" className="btn-secondary" onClick={onOpenBarista}>Find my brew with AI</button>
  </div>;
}

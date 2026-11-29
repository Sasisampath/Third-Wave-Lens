import type { MenuItem } from "../shared/types.ts";
import assets from "./productAssets.json";

const supported = new Set(Object.keys(assets));
export function withProductAssets(item: MenuItem): MenuItem {
  const asset = assets[item.slug as keyof typeof assets];
  return asset ? { ...item, ...asset } : item;
}
// A real API record is required. No catalogue IDs, prices or availability are fabricated.
export async function availableProductItems(items: MenuItem[]): Promise<MenuItem[]> {
  const checked = await Promise.all(items.map(async raw => {
    if (!raw.isAvailable || !supported.has(raw.slug)) return null;
    const item = withProductAssets(raw);
    const paths = [item.modelGlbPath, item.modelUsdzPath, item.imagePath];
    const valid = await Promise.all(paths.map(async path => {
      if (!path || !path.startsWith("/assets/")) return false;
      try { const r = await fetch(path, { method: "HEAD" }); return r.ok && !(r.headers.get("content-type") ?? "").includes("text/html"); }
      catch { return false; }
    }));
    return valid.every(Boolean) ? item : null;
  }));
  return checked.filter((item): item is MenuItem => item !== null);
}

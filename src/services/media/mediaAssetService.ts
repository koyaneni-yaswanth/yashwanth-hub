const STORAGE_KEY = 'yash_cinematic_published_assets_v1';

export interface PublishedCinematicAsset {
  chapterId: string;
  url: string;
  modelId: string;
  publishedAt: string;
}

export function listPublishedAssets(): Record<string, PublishedCinematicAsset> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PublishedCinematicAsset>) : {};
  } catch {
    return {};
  }
}

export function publishCinematicAsset(asset: PublishedCinematicAsset): void {
  if (typeof localStorage === 'undefined') return;
  const current = listPublishedAssets();
  current[asset.chapterId] = asset;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
}

export function unpublishCinematicAsset(chapterId: string): void {
  if (typeof localStorage === 'undefined') return;
  const current = listPublishedAssets();
  delete current[chapterId];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
}

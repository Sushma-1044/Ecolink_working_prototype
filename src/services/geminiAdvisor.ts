import type { WasteAdviceResult, WasteListing } from '../types/ecolink';

export async function fetchWasteReuseAdvice(
  listing: Pick<
    WasteListing,
    'title' | 'category' | 'quantity' | 'unit' | 'locationCluster' | 'purityNotes'
  >
): Promise<WasteAdviceResult> {
  const res = await fetch('/api/gemini/advise-waste', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(listing),
  });

  const payload = (await res.json()) as WasteAdviceResult & { error?: string };
  if (!res.ok) {
    throw new Error(payload.error || 'Failed to get AI reuse recommendations.');
  }
  return payload;
}

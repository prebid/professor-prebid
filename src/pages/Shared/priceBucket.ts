/**
 * The price Prebid sends to the ad server for a bid: its `hb_pb` targeting value, the CPM rounded down to the
 * configured price granularity (and capped at the granularity's maximum). Prebid sets it before emitting
 * `bidResponse`, so bids from `bidResponse`, `auctionEnd.bidsReceived` and `bidWon` all carry it.
 * Bids without targeting (no-bids, zero CPM) have none.
 */
export const getAdServerPrice = (bid: unknown): string | undefined => {
  const targeting = (bid as { adserverTargeting?: Record<string, unknown> } | null | undefined)?.adserverTargeting;
  const raw = targeting?.hb_pb;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value == null) return undefined;
  const text = String(value).trim();
  return text === '' ? undefined : text;
};

/** The ad server price as a number, for sorting and filtering; NaN when the bid has none. */
export const getAdServerPriceNumber = (bid: unknown): number => {
  const price = getAdServerPrice(bid);
  return price === undefined ? Number.NaN : Number(price);
};

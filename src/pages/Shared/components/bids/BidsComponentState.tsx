import { useState, useContext, useMemo, useCallback } from 'react';
import AppStateContext from '../../contexts/appStateContext';
import { getAdServerPrice } from '../../priceBucket';
import { createQueryEngine, distinct, getSortValue, getWidthXHeightStringFromBid, NUMERIC_FIELD_KEYS } from '../autocomplete/utils';

export const BID_FIELD_MAP = {
  bidder: (b: any) => b?.bidder,
  // Where the row came from in auctionEnd: 'received' (bidsReceived) or 'nobid' (noBids). A received bid may have a CPM of 0.
  status: (b: any) => b?._status,
  currency: (b: any) => b?.currency,
  adunitcode: (b: any) => b?.adUnitCode,
  mediatype: (b: any) => b?.mediaType,
  cpm: (b: any) => b?.cpm,
  width: (b: any) => b?.width,
  height: (b: any) => b?.height,
  ttl: (b: any) => b?.ttl,
  timetorespond: (b: any) => b?.timeToRespond,
  originalcpm: (b: any) => b?.originalCpm,
  hbpb: (b: any) => getAdServerPrice(b),
  size: (b: any) => b?.size ?? (b?.width && b?.height ? `${b.width}x${b.height}` : ''),
} as const;

export const getBidKey = (bid: any): string => bid._stableKey ?? bid.requestId ?? `${bid.auctionId || ''}-${bid.adUnitCode || ''}-${bid.bidder || ''}`;

const bidsQueryEngine = createQueryEngine<any>(BID_FIELD_MAP);

const buildBidSuggestions = (bids: any[]): string[] => {
  const keySuggestions = (Object.keys(BID_FIELD_MAP) as string[]).map((key) => `${key}:`);
  const numericStubs = (NUMERIC_FIELD_KEYS as readonly string[]).flatMap((key) => [`${key}>`, `${key}>=`, `${key}<`, `${key}<=`, `${key}=`]);

  const bidders = distinct(bids.map((b) => (b?.bidder ? `bidder:${String(b.bidder)}` : undefined)));
  const mediaTypes = distinct(bids.map((b) => (b?.mediaType ? `mediatype:${String(b.mediaType)}` : undefined)));
  const currencies = distinct(bids.map((b) => (b?.currency ? `currency:${String(b.currency)}` : undefined)));
  const adUnits = distinct(bids.map((b) => (b?.adUnitCode ? `adunitcode:${String(b.adUnitCode)}` : undefined)));
  const sizes = distinct(bids.map((bid) => (getWidthXHeightStringFromBid(bid) ? `size:${getWidthXHeightStringFromBid(bid)}` : undefined)));

  return Array.from(new Set<string>([...keySuggestions, ...numericStubs, 'status:received', 'status:nobid', ...bidders, ...mediaTypes, ...currencies, ...adUnits, ...sizes])).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
};

const sortBids = (sort: { key: string; dir: 'asc' | 'desc' }, filteredBids: any[]) => {
  const dir = sort.dir === 'asc' ? 1 : -1;
  return [...filteredBids].sort((a: any, b: any) => {
    const va = getSortValue(a, sort.key);
    const vb = getSortValue(b, sort.key);

    const aMissing = typeof va === 'number' ? !Number.isFinite(va) : va === '';
    const bMissing = typeof vb === 'number' ? !Number.isFinite(vb) : vb === '';

    // Missing handling: always put missing values at the bottom
    if (aMissing !== bMissing) {
      return aMissing ? 1 : -1;
    }

    if (typeof va === 'number' && typeof vb === 'number') {
      if (va === vb) return 0;
      return (va < vb ? -1 : 1) * dir;
    }

    // String compare with numeric option (e.g., bidder2 before bidder10)
    const sa = String(va);
    const sb = String(vb);
    const cmp = sa.localeCompare(sb, undefined, { numeric: true, sensitivity: 'base' });
    return cmp * dir;
  });
};

const BidsComponentState = () => {
  const [globalOpen, setGlobalOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' }>({ key: 'cpm', dir: 'desc' });

  const { auctionEndEvents } = useContext(AppStateContext);

  const bidsReceived = useMemo(
    () => auctionEndEvents.flatMap((e, eventIndex) => (e.args?.bidsReceived ?? []).map((b: any, i: number) => ({ ...b, auctionId: b.auctionId || e.args?.auctionId, _status: 'received', _stableKey: `bidsReceived-${e.args?.auctionId || eventIndex}-${i}` }))),
    [auctionEndEvents]
  );
  const noBids = useMemo(
    () => auctionEndEvents.flatMap((e, eventIndex) => (e.args?.noBids ?? []).map((b: any, i: number) => ({ ...b, auctionId: b.auctionId || e.args?.auctionId, _status: 'nobid', _stableKey: `noBids-${e.args?.auctionId || eventIndex}-${i}` }))),
    [auctionEndEvents]
  );

  const counts = useMemo(
    () => ({
      all: bidsReceived.length + noBids.length,
      received: bidsReceived.length,
      nobid: noBids.length,
    }),
    [bidsReceived.length, noBids.length]
  );

  const suggestions = useMemo(() => buildBidSuggestions(bidsReceived as any[]), [bidsReceived]);

  const toggleSort = useCallback((key: string) => setSort((prev) => (prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' })), []);

  const filterFn = useMemo(() => bidsQueryEngine.runQuery(query), [query]);
  const filteredBids = useMemo(() => [...bidsReceived, ...noBids].filter(filterFn), [bidsReceived, noBids, filterFn]);

  const sortedBids = useMemo(() => sortBids(sort, filteredBids), [filteredBids, sort]);

  const toggleGlobalOpen = useCallback(() => setGlobalOpen((prev) => !prev), []);

  return {
    globalOpen,
    toggleGlobalOpen,
    query,
    setQuery,
    sort,
    toggleSort,
    counts,
    suggestions,
    sortedBids,
    filteredBids, // Exposed for download
    BID_FIELD_MAP,
  };
};

export default BidsComponentState;

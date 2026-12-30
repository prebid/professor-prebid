import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { describe, it, expect } from 'vitest';
import BidsComponentState, { getBidKey, BID_FIELD_MAP } from './BidsComponentState';
import AppStateContext from '../../contexts/appStateContext';

describe('BidsComponentState', () => {
  it('handles getBidKey with and without requestId', () => {
    expect(getBidKey({ requestId: 'req-123' } as any)).toBe('req-123');
    expect(getBidKey({ adUnitCode: 'slot-1', bidder: 'rubicon', timeToRespond: 150 } as any)).toBe('-slot-1-rubicon');
  });

  it('evaluates BID_FIELD_MAP accessors', () => {
    const bid: any = {
      bidder: 'rubicon',
      currency: 'USD',
      adUnitCode: 'slot-1',
      mediaType: 'banner',
      cpm: 2.5,
      width: 300,
      height: 250,
      ttl: 300,
      timeToRespond: 120,
      originalCpm: 2.5,
      size: '300x250',
    };

    expect(BID_FIELD_MAP.bidder(bid)).toBe('rubicon');
    expect(BID_FIELD_MAP.currency(bid)).toBe('USD');
    expect(BID_FIELD_MAP.adunitcode(bid)).toBe('slot-1');
    expect(BID_FIELD_MAP.mediatype(bid)).toBe('banner');
    expect(BID_FIELD_MAP.cpm(bid)).toBe(2.5);
    expect(BID_FIELD_MAP.width(bid)).toBe(300);
    expect(BID_FIELD_MAP.height(bid)).toBe(250);
    expect(BID_FIELD_MAP.ttl(bid)).toBe(300);
    expect(BID_FIELD_MAP.timetorespond(bid)).toBe(120);
    expect(BID_FIELD_MAP.originalcpm(bid)).toBe(2.5);
    expect(BID_FIELD_MAP.size(bid)).toBe('300x250');
    expect(BID_FIELD_MAP.hbpb(bid)).toBeUndefined();
    expect(BID_FIELD_MAP.hbpb({ ...bid, adserverTargeting: { hb_pb: '2.50' } })).toBe('2.50');
  });

  it('splits received bids and no-bids by where they came from, not by cpm', () => {
    const mockContext: any = {
      auctionEndEvents: [
        {
          args: {
            auctionId: 'a1',
            // A zero-CPM bid (allowZeroCpmBids) is still a received bid.
            bidsReceived: [
              { bidder: 'rubicon', cpm: 1.5 },
              { bidder: 'ix', cpm: 0 },
            ],
            noBids: [{ bidder: 'msft' }, { bidder: 'adf' }],
          },
        },
      ],
    };
    const wrapper = ({ children }: { children: React.ReactNode }) => <AppStateContext.Provider value={mockContext}>{children}</AppStateContext.Provider>;
    const { result } = renderHook(() => BidsComponentState(), { wrapper });

    expect(result.current.counts).toEqual({ all: 4, received: 2, nobid: 2 });

    act(() => {
      result.current.setQuery('status:received');
    });
    expect(result.current.sortedBids.map((b: any) => b.bidder).sort()).toEqual(['ix', 'rubicon']);

    act(() => {
      result.current.setQuery('status:nobid');
    });
    expect(result.current.sortedBids.map((b: any) => b.bidder).sort()).toEqual(['adf', 'msft']);
    expect(result.current.suggestions).toEqual(expect.arrayContaining(['status:received', 'status:nobid']));
  });

  it('sorts and filters by the hb_pb price bucket, not the raw cpm', () => {
    const mockContext: any = {
      auctionEndEvents: [
        {
          args: {
            bidsReceived: [
              // Above the granularity cap: the highest CPM, but GAM sees it at 20.00.
              { bidder: 'rubicon', cpm: 42.5, adserverTargeting: { hb_pb: '20.00' } },
              { bidder: 'appnexus', cpm: 1.37, adserverTargeting: { hb_pb: '1.30' } },
              { bidder: 'ix', cpm: 25, adserverTargeting: { hb_pb: '20.00' } },
              { bidder: 'criteo', cpm: 3.99, adserverTargeting: { hb_pb: '3.90' } },
            ],
            noBids: [{ bidder: 'pubmatic' }],
          },
        },
      ],
    };
    const wrapper = ({ children }: { children: React.ReactNode }) => <AppStateContext.Provider value={mockContext}>{children}</AppStateContext.Provider>;
    const { result } = renderHook(() => BidsComponentState(), { wrapper });

    act(() => {
      result.current.toggleSort('hbpb');
    });
    expect(result.current.sort).toEqual({ key: 'hbpb', dir: 'asc' });
    // Bids without a bucket go to the bottom.
    expect(result.current.sortedBids.map((b: any) => b.bidder)).toEqual(['appnexus', 'criteo', 'rubicon', 'ix', 'pubmatic']);

    act(() => {
      result.current.setQuery('hb_pb>=20');
    });
    expect(result.current.sortedBids.map((b: any) => b.bidder).sort()).toEqual(['ix', 'rubicon']);

    act(() => {
      result.current.setQuery('hbpb<2');
    });
    expect(result.current.sortedBids.map((b: any) => b.bidder)).toEqual(['appnexus']);
  });

  it('manages hook state, sorting, missing values, and toggles', () => {
    const mockContext: any = {
      auctionEndEvents: [
        {
          args: {
            bidsReceived: [
              { bidder: 'rubicon', cpm: 5, timeToRespond: 100, width: 300, height: 250, currency: 'USD', adUnitCode: 'slot-1' },
              { bidder: 'appnexus', cpm: 2, timeToRespond: 200, width: 728, height: 90, currency: 'EUR', adUnitCode: 'slot-2' },
              { bidder: 'criteo', cpm: undefined, timeToRespond: 150 },
            ],
            noBids: [{ bidder: 'pubmatic', adUnitCode: 'slot-1' }],
          },
        },
      ],
    };

    const wrapper = ({ children }: { children: React.ReactNode }) => <AppStateContext.Provider value={mockContext}>{children}</AppStateContext.Provider>;

    const { result } = renderHook(() => BidsComponentState(), { wrapper });

    expect(result.current.counts.all).toBe(4);
    expect(result.current.counts.received).toBe(3);
    expect(result.current.counts.nobid).toBe(1);
    expect(result.current.suggestions.length).toBeGreaterThan(0);

    act(() => {
      result.current.toggleGlobalOpen();
    });
    expect(result.current.globalOpen).toBe(true);

    act(() => {
      result.current.toggleSort('cpm');
    });
    expect(result.current.sort.dir).toBe('asc');

    act(() => {
      result.current.toggleSort('bidder');
    });
    expect(result.current.sort.key).toBe('bidder');
    expect(result.current.sort.dir).toBe('asc');

    act(() => {
      result.current.setQuery('bidder:rubicon');
    });
    expect(result.current.sortedBids.length).toBe(1);
  });
});

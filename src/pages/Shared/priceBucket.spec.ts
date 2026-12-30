import { describe, it, expect } from 'vitest';
import { getAdServerPrice, getAdServerPriceNumber } from './priceBucket';

describe('getAdServerPrice', () => {
  it('reads hb_pb from the bid targeting', () => {
    expect(getAdServerPrice({ cpm: 1.37, adserverTargeting: { hb_pb: '1.30' } })).toBe('1.30');
  });

  it('keeps the capped bucket when the CPM is above the granularity maximum', () => {
    expect(getAdServerPrice({ cpm: 42.5, adserverTargeting: { hb_pb: '20.00' } })).toBe('20.00');
  });

  it('accepts numbers and the first value of an array', () => {
    expect(getAdServerPrice({ adserverTargeting: { hb_pb: 2.5 } })).toBe('2.5');
    expect(getAdServerPrice({ adserverTargeting: { hb_pb: ['0.50', '0.40'] } })).toBe('0.50');
  });

  it('returns undefined when the bid has no price bucket', () => {
    expect(getAdServerPrice(undefined)).toBeUndefined();
    expect(getAdServerPrice(null)).toBeUndefined();
    expect(getAdServerPrice({ cpm: 1 })).toBeUndefined();
    expect(getAdServerPrice({ adserverTargeting: {} })).toBeUndefined();
    expect(getAdServerPrice({ adserverTargeting: { hb_pb: '  ' } })).toBeUndefined();
    expect(getAdServerPrice({ adserverTargeting: { hb_pb: null } })).toBeUndefined();
  });
});

describe('getAdServerPriceNumber', () => {
  it('parses the bucket and is NaN without one', () => {
    expect(getAdServerPriceNumber({ adserverTargeting: { hb_pb: '1.30' } })).toBe(1.3);
    expect(getAdServerPriceNumber({})).toBeNaN();
  });
});

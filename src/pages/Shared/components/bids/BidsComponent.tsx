import React, { useState, useCallback, useEffect } from 'react';
import Grid from '@mui/material/Grid';
import { IconButton, Paper, Tooltip, Typography } from '@mui/material';
import { Bid } from 'prebid.js/types.d.ts';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import { SxProps } from '@mui/material';
import AppsIcon from '@mui/icons-material/Apps';
import JSONViewerComponent from '../JSONViewerComponent';
import BidsComponentState, { getBidKey } from './BidsComponentState';
import { DownloadButton } from '../DownloadButton';
import { TabEmptyState, TabToolbar } from '../TabToolbar';
import { getAdServerPrice } from '../../priceBucket';

export const BidsComponent = (): JSX.Element => {
  const { globalOpen, toggleGlobalOpen, query, setQuery, sort, toggleSort, counts, suggestions, sortedBids, BID_FIELD_MAP } = BidsComponentState();

  return (
    <Grid container sx={{ width: '100%' }}>
      <TabToolbar
        stats={[
          { label: `All (${counts.all})`, onClick: () => setQuery(''), selected: query === '' },
          { label: `Received (${counts.received})`, onClick: () => setQuery('status:received'), selected: query === 'status:received' },
          { label: `No Bids (${counts.nobid})`, onClick: () => setQuery('status:nobid'), selected: query === 'status:nobid' },
        ]}
        search={{ query, onQueryChange: setQuery, options: suggestions, fieldKeys: Object.keys(BID_FIELD_MAP), placeholder: 'Filter bids...' }}
        actions={<DownloadButton data={() => sortedBids.map(({ _stableKey, _status, ...b }: any) => b)} fileName="filtered-bids" tooltip="Download filtered bids as JSON" />}
      />
      {sortedBids.length === 0 ? (
        <TabEmptyState>No matching bids</TabEmptyState>
      ) : (
        <>
          <HeaderRow globalOpen={globalOpen} toggleGlobalOpen={toggleGlobalOpen} sort={sort} onSort={toggleSort} />
          {sortedBids.map((bid) => (
            <BidRowComponent key={getBidKey(bid)} bid={bid} globalOpen={globalOpen} />
          ))}
        </>
      )}
    </Grid>
  );
};

export const GridCell = ({ children, cols = 1, sx, variant, ...rest }: { children: React.ReactNode; cols?: number; sx?: SxProps; variant?: 'h2' | 'body1' | 'body2'; [key: string]: any }) => (
  <Grid size={{ xs: cols }} sx={sx} {...rest}>
    <Paper sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Typography sx={{ p: 0.5, width: '100%' }} variant={variant || 'body1'} component="div" align="center">
        {children}
      </Typography>
    </Paper>
  </Grid>
);

const useRowExpand = (globalOpen?: boolean) => {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(globalOpen ?? false), [globalOpen]);
  const toggle = useCallback(() => setOpen((prev) => !prev), []);
  return { open, toggle } as const;
};

const truncate = (text?: string, length = 30): string => (text && text.length > length ? `${text.substring(0, length)}…` : text ?? '');

const formatCpm = (cpm?: any): string => {
  if (cpm == null || String(cpm).trim() === '') return 'no cpm';
  if (typeof cpm === 'number' && Number.isFinite(cpm)) return `${Math.round(cpm * 100) / 100}`;
  const raw = String(cpm);
  const normalized = raw.includes(',') && !raw.includes('.') ? raw.replace(',', '.') : raw;
  const num = Number(normalized.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(num) ? `${Math.round(num * 100) / 100}` : 'no cpm';
};
const displaySize = (bid: Bid): string => (bid as any).size ?? (bid.width && bid.height ? `${bid.width} x ${bid.height}` : 'no size');

const ExpandedRowComponent = React.memo(({ bid }: { bid: Bid }) => {
  const { _stableKey, _status, ...cleanBid } = bid as any;
  return (
    <>
      <Grid size={{ xs: 0.62 }} />
      <Grid size={{ xs: 11.38 }}>
        <Paper sx={{ width: '100%', height: '100%' }}>
          <JSONViewerComponent src={cleanBid} />
        </Paper>
      </Grid>
    </>
  );
});

export const BidRowComponent = React.memo(({ bid, globalOpen }: { bid: Bid; globalOpen?: boolean }) => {
  const { open, toggle } = useRowExpand(globalOpen);

  return (
    <>
      <GridCell sx={IconCellStyles} cols={0.62}>
        <Tooltip title={open ? 'Collapse' : 'Expand'}>
          <IconButton size="small" onClick={toggle} aria-label={open ? 'collapse row' : 'expand row'} aria-expanded={open}>
            {open ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
          </IconButton>
        </Tooltip>
      </GridCell>
      <GridCell cols={2.38}>{bid.bidder}</GridCell>
      <GridCell cols={1}>{formatCpm(bid.cpm)}</GridCell>
      <GridCell cols={1}>{getAdServerPrice(bid) ?? '-'}</GridCell>
      <GridCell cols={1.5}>{bid.currency || 'no currency'}</GridCell>
      <GridCell cols={2.5}>{truncate(bid.adUnitCode, 30)}</GridCell>
      <GridCell cols={1}>{displaySize(bid)}</GridCell>
      <GridCell cols={2}>{bid.mediaType || 'no mediaType'}</GridCell>
      {open && <ExpandedRowComponent bid={bid} />}
    </>
  );
});

export const IconCellStyles: SxProps = {
  justifyContent: 'center',
  '& div > p > svg': { fontSize: 15 },
  '& div ': { display: 'flex', justifyContent: 'center', alignContent: 'center' },
};

const HEADERS: ReadonlyArray<{ label: string; cols: number; key: string; tooltip?: string }> = Object.freeze([
  { label: 'Bidder Code', cols: 2.38, key: 'bidder' },
  { label: 'CPM', cols: 1, key: 'cpm' },
  { label: 'hb_pb', cols: 1, key: 'hbpb', tooltip: 'Price granularity bucket' },
  { label: 'Currency', cols: 1.5, key: 'currency' },
  { label: 'AdUnit Code', cols: 2.5, key: 'adUnitCode' },
  { label: 'Size', cols: 1, key: 'size' },
  { label: 'Media Type', cols: 2, key: 'mediaType' },
]);

export const HeaderRow = React.memo(({ globalOpen, toggleGlobalOpen, sort, onSort }: { globalOpen: boolean; toggleGlobalOpen: () => void; sort: { key: string; dir: 'asc' | 'desc' }; onSort: (key: string) => void }) => (
  <>
    <GridCell cols={0.62} sx={IconCellStyles}>
      <Tooltip title={globalOpen ? 'Collapse all' : 'Expand all'}>
        <IconButton size="small" onClick={toggleGlobalOpen} aria-label={globalOpen ? 'collapse all rows' : 'expand all rows'}>
          <AppsIcon />
        </IconButton>
      </Tooltip>
    </GridCell>
    {HEADERS.map((h) => (
      <GridCell key={h.label} variant="h2" cols={h.cols} sx={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => onSort(h.key)} role="columnheader" aria-sort={sort.key === h.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
        <Tooltip title={h.tooltip ? `${h.tooltip}. Click to sort.` : `Sort by ${h.label}`}>
          <span>
            {h.label}
            {sort.key === h.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
          </span>
        </Tooltip>
      </GridCell>
    ))}
  </>
));

export default BidsComponent;

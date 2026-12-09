import React, { useState } from 'react';
import { Box, IconButton, Tooltip, useTheme } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CheckIcon from '@mui/icons-material/Check';

const getType = (value: any) => {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
};

/** Copies `text` to the clipboard and flags success for two seconds; rejects quietly where the clipboard is unavailable (an unfocused DevTools panel, for example). */
const useCopy = (): [boolean, (text: string) => void] => {
  const [copied, setCopied] = useState(false);
  const copy = (text: string) => {
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(text))
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch((e) => console.error('Failed to copy', e));
  };
  return [copied, copy];
};

/**
 * Copies one value: a string as its raw text (an ad's markup, say, unescaped), anything else as JSON. Faint until its row is hovered.
 * A plain button with a native title, not an MUI Tooltip/IconButton: every value in a tree gets one, and those made large trees several times slower to render.
 */
const CopyValueButton = ({ value, indentWidth }: { value: any; indentWidth: number }) => {
  const [copied, copy] = useCopy();
  return (
    <button
      type="button"
      className="jv-copy"
      aria-label="Copy value"
      title={copied ? 'Copied!' : 'Copy value'}
      onClick={(e) => {
        e.stopPropagation();
        // Serialised on click, not on every render.
        copy(typeof value === 'string' ? value : JSON.stringify(value, null, indentWidth));
      }}
      style={{ border: 0, background: 'none', padding: 0, marginLeft: 4, cursor: 'pointer', color: 'inherit', lineHeight: 0, verticalAlign: 'middle', opacity: copied ? 0.7 : 0.15 }}
    >
      {copied ? <CheckIcon style={{ fontSize: 12 }} color="success" /> : <ContentCopyIcon style={{ fontSize: 12 }} />}
    </button>
  );
};

/** Shows a row's own copy button at full strength while the row is hovered or the button has keyboard focus. Set once on the viewer, not per row. */
const rowHover = { '& .jv-row:hover > .jv-copy, & .jv-copy:focus-visible': { opacity: '0.7 !important' } };

/** A string value: one longer than `collapseAfter` shows shortened and expands on click. */
const StringValue = ({ value, collapseAfter, color }: { value: string; collapseAfter?: number; color: string }) => {
  const [expanded, setExpanded] = useState(false);
  const isLong = !!collapseAfter && value.length > collapseAfter;

  if (!isLong) return <span style={{ color }}>"{value}"</span>;

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Selecting part of the string must not fold it away under the cursor.
    if (window.getSelection?.()?.toString()) return;
    setExpanded(!expanded);
  };

  return (
    <span role="button" title={expanded ? 'Click to collapse' : `Click to show all ${value.length} characters`} onClick={toggle} style={{ color, cursor: 'pointer', whiteSpace: expanded ? 'pre-wrap' : undefined, wordBreak: expanded ? 'break-all' : undefined }}>
      "{expanded ? value : `${value.substring(0, collapseAfter)}...`}"
    </span>
  );
};

const JsonNode = ({ keyName, value, depth, collapsedDepth, isLast, indentWidth, collapseStringsAfterLength, sortKeys, isRoot }: any) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const syntaxColors = {
    key: isDark ? '#9cdcfe' : '#0451a5',
    string: isDark ? '#ce9178' : '#a31515',
    number: isDark ? '#b5cea8' : '#098658',
    boolean: isDark ? '#569cd6' : '#0000ff',
    null: isDark ? '#569cd6' : '#0000ff',
    bracket: isDark ? '#d4d4d4' : '#333333',
  };

  const type = getType(value);
  const isComplex = type === 'object' || type === 'array';

  const isInitiallyCollapsed = typeof collapsedDepth === 'boolean' ? collapsedDepth : depth >= (collapsedDepth ?? 3);

  const [expanded, setExpanded] = useState(!isInitiallyCollapsed);

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    setExpanded(!expanded);
  };

  const indentPx = isRoot ? 0 : indentWidth * 8;
  const paddingLeft = `${indentPx}px`;

  const renderValue = () => {
    if (type === 'string') {
      return <StringValue value={value as string} collapseAfter={collapseStringsAfterLength} color={syntaxColors.string} />;
    }
    if (type === 'number') {
      return <span style={{ color: syntaxColors.number }}>{value}</span>;
    }
    if (type === 'boolean') {
      return <span style={{ color: syntaxColors.boolean }}>{value ? 'true' : 'false'}</span>;
    }
    if (type === 'null') {
      return <span style={{ color: syntaxColors.null }}>null</span>;
    }
    return null;
  };

  if (!isComplex) {
    return (
      <div className="jv-row" style={{ paddingLeft, lineHeight: '1.5', fontFamily: 'monospace' }}>
        {keyName !== undefined && <span style={{ color: syntaxColors.key }}>"{keyName}"</span>}
        {keyName !== undefined && <span style={{ color: syntaxColors.bracket }}>: </span>}
        {renderValue()}
        {!isLast && <span style={{ color: syntaxColors.bracket }}>,</span>}
        <CopyValueButton value={value} indentWidth={indentWidth} />
      </div>
    );
  }

  const isArray = type === 'array';
  const openBracket = isArray ? '[' : '{';
  const closeBracket = isArray ? ']' : '}';

  let childrenEntries = isArray ? Array.from(value) : Object.entries(value);

  if (sortKeys && !isArray) {
    childrenEntries = (childrenEntries as [string, any][]).sort((a, b) => a[0].localeCompare(b[0]));
  }

  const isEmpty = childrenEntries.length === 0;

  return (
    <div style={{ paddingLeft, lineHeight: '1.5', fontFamily: 'monospace' }}>
      <div
        className="jv-row"
        style={{
          display: 'flex',
          alignItems: 'center',
          cursor: isEmpty ? 'default' : 'pointer',
          userSelect: 'none',
        }}
        onClick={isEmpty ? undefined : toggle}
      >
        <div
          style={{
            width: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: isRoot ? 0 : -16,
          }}
        >
          {!isEmpty && (expanded ? <ExpandMoreIcon style={{ fontSize: 16, color: syntaxColors.bracket }} /> : <ChevronRightIcon style={{ fontSize: 16, color: syntaxColors.bracket }} />)}
        </div>

        {keyName !== undefined && <span style={{ color: syntaxColors.key }}>"{keyName}"</span>}
        {keyName !== undefined && <span style={{ color: syntaxColors.bracket }}>: </span>}
        <span style={{ color: syntaxColors.bracket }}>
          {openBracket}
          {!expanded && !isEmpty && ` ... ${closeBracket}${!isLast ? ',' : ''}`}
          {isEmpty && `${closeBracket}${!isLast ? ',' : ''}`}
        </span>
        {/* The root already has the viewer's own copy button. */}
        {!isRoot && <CopyValueButton value={value} indentWidth={indentWidth} />}
      </div>

      {expanded && !isEmpty && (
        <div>
          {isArray
            ? (childrenEntries as any[]).map((val, idx) => (
                <JsonNode
                  key={idx}
                  value={val}
                  depth={depth + 1}
                  collapsedDepth={collapsedDepth}
                  isLast={idx === childrenEntries.length - 1}
                  indentWidth={indentWidth}
                  collapseStringsAfterLength={collapseStringsAfterLength}
                  sortKeys={sortKeys}
                  isRoot={false}
                />
              ))
            : (childrenEntries as [string, any][]).map(([k, v], idx) => (
                <JsonNode
                  key={k}
                  keyName={k}
                  value={v}
                  depth={depth + 1}
                  collapsedDepth={collapsedDepth}
                  isLast={idx === childrenEntries.length - 1}
                  indentWidth={indentWidth}
                  collapseStringsAfterLength={collapseStringsAfterLength}
                  sortKeys={sortKeys}
                  isRoot={false}
                />
              ))}
          <div style={{ paddingLeft: isRoot ? '16px' : 0, color: syntaxColors.bracket }}>
            {closeBracket}
            {!isLast ? ',' : ''}
          </div>
        </div>
      )}
    </div>
  );
};

export interface IJSONViewerComponentProps {
  src: any;
  name?: string | false | null;
  collapsed?: number | boolean;
  displayObjectSize?: boolean;
  displayDataTypes?: boolean;
  sortKeys?: boolean;
  quotesOnKeys?: boolean;
  indentWidth?: number;
  collapseStringsAfterLength?: number | undefined;
  style?: React.CSSProperties;
}

const JSONViewerComponent = ({ src = null, name = null, collapsed = 3, displayObjectSize = false, displayDataTypes = false, sortKeys = false, indentWidth = 2, collapseStringsAfterLength = 100, style }: IJSONViewerComponentProps): JSX.Element => {
  const [copied, copy] = useCopy();
  const theme = useTheme();

  const isDark = theme.palette.mode === 'dark';
  const bgColor = isDark ? 'transparent' : 'transparent';

  const handleCopy = () => copy(JSON.stringify(src, null, indentWidth));

  return (
    <Box
      style={{
        position: 'relative',
        fontSize: '12px',
        fontFamily: 'roboto, sans-serif',
        padding: '15px',
        backgroundColor: bgColor,
        borderRadius: '4px',
        overflowX: 'auto',
        ...style,
      }}
      sx={rowHover}
    >
      <Box style={{ position: 'absolute', top: 8, right: 8, zIndex: 1 }}>
        <Tooltip title={copied ? 'Copied!' : 'Copy JSON'}>
          <IconButton onClick={handleCopy} size="small" style={{ opacity: 0.7 }}>
            {copied ? <CheckIcon fontSize="small" color="success" /> : <ContentCopyIcon fontSize="small" />}
          </IconButton>
        </Tooltip>
      </Box>
      <Box style={{ paddingRight: 40, overflowX: 'auto', minWidth: 'fit-content' }}>
        <JsonNode
          keyName={name !== false && name !== null && name !== '' ? String(name) : undefined}
          value={src}
          depth={0}
          collapsedDepth={collapsed}
          isLast={true}
          indentWidth={indentWidth}
          collapseStringsAfterLength={collapseStringsAfterLength}
          sortKeys={sortKeys}
          isRoot={true}
        />
      </Box>
    </Box>
  );
};

export default JSONViewerComponent;

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import JSONViewerComponent from './JSONViewerComponent';

const adm = `<div id="ad">${'x'.repeat(300)}</div>`;

describe('JSONViewerComponent', () => {
  afterEach(() => vi.restoreAllMocks());

  it('renders JSON viewer with provided object', () => {
    const testData = { key: 'value' };
    const { container } = render(<JSONViewerComponent src={testData} name="testJson" />);
    expect(container).toBeTruthy();
  });

  it('shows short strings in full', () => {
    render(<JSONViewerComponent src={{ key: 'value' }} />);
    expect(screen.getByText('"value"')).toBeTruthy();
  });

  it('gives every value except the root its own copy button', () => {
    render(<JSONViewerComponent src={{ str: 'a', num: 1, bool: true, nil: null, obj: { x: 1 }, arr: [2] }} collapsed={false} />);
    // str, num, bool, nil, obj, obj.x, arr, arr[0]
    expect(screen.getAllByLabelText('Copy value')).toHaveLength(8);
  });

  it.each([
    ['a number', { n: 42 }, '42'],
    ['null', { n: null }, 'null'],
    ['a short string, without quotes', { n: 'hb_pb' }, 'hb_pb'],
    ['a nested object, as JSON', { n: { x: 1 } }, '{\n  "x": 1\n}'],
  ])('copies %s', async (_label, src, expected) => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    render(<JSONViewerComponent src={src} />);
    fireEvent.click(screen.getAllByLabelText('Copy value')[0]);

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expected));
  });

  it('shortens a long string and shows all of it on click, and shortens it again on a second click', () => {
    render(<JSONViewerComponent src={{ ad: adm }} collapseStringsAfterLength={100} />);
    const value = screen.getByRole('button', { name: `"${adm.substring(0, 100)}..."` });

    fireEvent.click(value);
    expect(value.textContent).toBe(`"${adm}"`);

    fireEvent.click(value);
    expect(value.textContent).toBe(`"${adm.substring(0, 100)}..."`);
  });

  it('keeps a long string expanded while text in it is selected', () => {
    render(<JSONViewerComponent src={{ ad: adm }} collapseStringsAfterLength={100} />);
    const value = screen.getByRole('button', { name: /^"<div id="ad">/ });
    fireEvent.click(value);

    vi.spyOn(window, 'getSelection').mockReturnValue({ toString: () => 'xxx' } as Selection);
    fireEvent.click(value);
    expect(value.textContent).toBe(`"${adm}"`);
  });

  it('copies the raw, unescaped text of a long string', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    render(<JSONViewerComponent src={{ ad: adm }} collapseStringsAfterLength={100} />);
    fireEvent.click(screen.getByLabelText('Copy value'));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(adm));
  });
});

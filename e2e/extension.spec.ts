import { test, expect } from './fixtures/extensionTest';
import { waitForDetectedPrebid } from './helpers/extensionTestUtils';
import { waitForMcpBridge } from './helpers/mcpTestHelpers';

const MOCK_PREBID_PAGE = `
  <html>
    <head>
      <script>
        const listeners = {};
        const storedEvents = [];
        window._pbjsGlobals = ['pbjs'];
        window.pbjs = {
          que: { push: (fn) => fn() },
          version: '1.0.0',
          installedModules: ['appnexusBidAdapter'],
          bidderSettings: {},
          onEvent: (event, handler) => (listeners[event] = [...(listeners[event] || []), handler]),
          getEvents: () => storedEvents,
          getConfig: () => ({ bidderTimeout: 1000 }),
          getUserIdsAsEids: () => [],
        };
        window.listenerCount = (event) => (listeners[event] || []).length;
        window.triggerEvent = (event, args) => {
          storedEvents.push({ eventType: event, args, elapsedTime: Date.now() });
          (listeners[event] || []).forEach((fn) => fn(args));
        };
      </script>
    </head>
    <body><h1>Mock Prebid Page</h1></body>
  </html>
`;

test.describe('Professor Prebid Extension', () => {
  test('injects its script, listens to Prebid events and stores what it detects', async ({ extension, liveSite }) => {
    const { page } = liveSite;
    await page.route('https://example.com/mock-prebid', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: MOCK_PREBID_PAGE }));
    await page.goto('https://example.com/mock-prebid');

    // The injected script subscribes to Prebid's events.
    await page.waitForFunction(() => (window as any).listenerCount('auctionInit') > 0, null, { timeout: 10000 });
    await page.evaluate(() => (window as any).triggerEvent('auctionInit', { auctionId: 'test-auction' }));

    // The background stores the instance under the tab, with the page's version and config.
    const detected = await waitForDetectedPrebid(extension.serviceWorker, page.url(), 10000);
    expect(detected).not.toBeNull();
    expect(detected!.frameId).toBe('top-window');
    expect(detected!.namespace).toBe('pbjs');
    expect(detected!.details.version).toBe('1.0.0');
    expect(detected!.details.installedModules).toEqual(['appnexusBidAdapter']);
    expect(detected!.details.config).toEqual({ bidderTimeout: 1000 });

    await waitForMcpBridge(page);
    expect(await page.evaluate(() => (window as any).__PROFESSOR_PREBID_MCP__.bridgeVersion)).toBe('1.0.0');
  });

  // Issue #131: ad tags often run Prebid in an iframe without a src.
  for (const [name, fill] of [
    ['document.write', 'doc.open(); doc.write(html); doc.close();'],
    ['DOM insertion, keeping the about:blank URL', "const s = doc.createElement('script'); s.textContent = html.match(/<script>([^]*)<\\/script>/)[1]; doc.head.appendChild(s);"],
  ]) {
    test(`detects Prebid in a same-origin iframe without src filled by ${name}`, async ({ extension, liveSite }) => {
      const { page } = liveSite;
      await page.route('https://example.com/blank-iframe', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body><h1>Parent</h1></body></html>' }));
      await page.goto('https://example.com/blank-iframe');
      await page.evaluate(
        ([html, code]) => {
          const frame = document.createElement('iframe');
          document.body.appendChild(frame);
          new Function('doc', 'html', code)(frame.contentDocument, html);
        },
        [MOCK_PREBID_PAGE, fill]
      );

      const detected = await waitForDetectedPrebid(extension.serviceWorker, page.url(), 10000);
      expect(detected).not.toBeNull();
      // The panel compares this host with the events URL's before it downloads the events.
      expect(new URL(detected!.frameId).host).toBe('example.com');
      expect(detected!.details.version).toBe('1.0.0');
      expect(await page.evaluate(() => document.querySelector('iframe')!.contentDocument!.getElementById('professor_prebid-root'))).toBeNull();

      const frameIds = await extension.serviceWorker.evaluate(async (key) => Object.keys((await chrome.storage.local.get(key))[key]), detected!.tabKey);
      expect(frameIds.filter((id) => id !== 'top-window')).toHaveLength(1);
    });
  }
});

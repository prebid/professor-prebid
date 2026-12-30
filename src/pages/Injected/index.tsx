import React from 'react';
import { createRoot } from 'react-dom/client';
import InjectedApp from '../App/InjectedApp';
import { googleAdManager } from './googleAdManager';
import { addEventListenersForPrebid } from './prebid';
import { iabTcf } from './tcf';
import { initProfessorPrebidMcpBridge } from './mcpBridge';
import { detectIframe, generateUniqueId, isSameOriginIframe } from '../Shared/utils';
import { MCP_BRIDGE_ENABLE } from '../Shared/constants';

// about:blank and about:srcdoc have no host, but the panel only downloads events whose host matches the frame id's.
// Such a frame inherits its creator's origin, so put that in front.
const frameUrl = window.location.protocol === 'about:' ? `${window.origin}/${window.location.href}` : window.location.href;
const frameId = detectIframe() ? `${frameUrl}-${generateUniqueId()}` : 'top-window';
googleAdManager.init();
addEventListenersForPrebid(frameId);
iabTcf.init();
document.addEventListener(MCP_BRIDGE_ENABLE, () => initProfessorPrebidMcpBridge(), { once: true });

const injectApp = () => {
  if (document.body) {
    if (document.getElementById('professor_prebid-root')) return;
    const container = document.createElement('div');
    container.id = 'professor_prebid-root';
    container.style.position = 'fixed';
    container.style.top = '0';
    container.style.left = '0';
    container.style.width = '0';
    container.style.height = '0';
    container.style.overflow = 'visible';
    container.style.pointerEvents = 'none';
    container.style.zIndex = '9999999';
    document.body.appendChild(container);
    const root = createRoot(container);
    root.render(<InjectedApp />);
  } else {
    if (requestIdleCallback && typeof requestIdleCallback === 'function') {
      requestIdleCallback(injectApp);
    }
  }
};
// The overlay's events are only dispatched on the top document, so in a same-origin iframe it would do nothing
// but add an element to the page's markup (e.g. to the content of a rich text editor).
if (!isSameOriginIframe()) injectApp();

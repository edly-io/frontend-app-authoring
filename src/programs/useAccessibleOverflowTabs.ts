import { useEffect } from 'react';

/**
 * Paragon Tabs moves tabs that don't fit into a "More..." dropdown that is itself
 * rendered as an extra, empty tab, and its items don't say which one is open
 * (WCAG 4.1.2). Paragon gives no props for this, so the attributes are corrected
 * on the rendered markup and kept in sync as tabs move in and out of the menu.
 */
const syncOverflowTabs = (root: HTMLElement) => {
  root.querySelectorAll<HTMLElement>('.pgn__tab_more').forEach((moreTab) => {
    if (moreTab.getAttribute('role') !== 'presentation') {
      moreTab.setAttribute('role', 'presentation');
      moreTab.removeAttribute('aria-selected');
      moreTab.removeAttribute('aria-controls');
    }
    const active = moreTab.querySelector<HTMLElement>('.dropdown-item.active');
    const toggle = moreTab.querySelector<HTMLElement>('.dropdown-toggle');
    const label = active ? `More tabs, ${active.textContent?.trim()} selected` : 'More tabs';
    if (toggle && toggle.getAttribute('aria-label') !== label) {
      toggle.setAttribute('aria-label', label);
    }
    moreTab.querySelectorAll<HTMLElement>('.dropdown-menu').forEach((menu) => menu.setAttribute('role', 'menu'));
    moreTab.querySelectorAll<HTMLElement>('.dropdown-item').forEach((item) => {
      item.setAttribute('role', 'menuitemradio');
      item.setAttribute('aria-checked', String(item.classList.contains('active')));
    });
  });
};

const useAccessibleOverflowTabs = (rootSelector: string, ready: boolean) => {
  useEffect(() => {
    const root = ready ? document.querySelector<HTMLElement>(rootSelector) : null;
    if (!root) { return undefined; }
    syncOverflowTabs(root);
    // Only class changes are watched, so the attributes set here never re-trigger it.
    const observer = new MutationObserver(() => syncOverflowTabs(root));
    observer.observe(root, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, [rootSelector, ready]);
};

export default useAccessibleOverflowTabs;

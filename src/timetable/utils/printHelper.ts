/**
 * Helper utility for handling print functionality across desktop browsers,
 * mobile browsers, and iOS standalone PWAs (Home Screen apps).
 */

export const isIosDevice = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
};

export const isIosStandalone = (): boolean => {
  if (!isIosDevice()) return false;
  const isStandalone =
    (window.navigator as any).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;
  return Boolean(isStandalone);
};

export interface PrintOptions {
  tab?: string;
  mode?: string;
  title?: string;
}

export const triggerPrint = (options?: PrintOptions) => {
  if (isIosStandalone()) {
    // Show iOS print assistance modal ONLY.
    // NEVER call window.print() in iOS standalone mode — WebKit will crash into a white screen!
    window.dispatchEvent(
      new CustomEvent('open-ios-print-modal', {
        detail: {
          tab: options?.tab || 'dashboard',
          mode: options?.mode,
          title: options?.title || 'Timetable Document',
        },
      })
    );
  } else {
    // Normal desktop, Mac, and standard mobile Safari/Chrome browser
    try {
      window.print();
    } catch (e) {
      console.warn('Print error:', e);
    }
  }
};

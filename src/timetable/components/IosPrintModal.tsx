import React, { useState, useEffect } from 'react';
import { Printer, Compass, Share2, Copy, Check, X, ExternalLink, Info } from 'lucide-react';
import { PrintOptions } from '../utils/printHelper';

export const IosPrintModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<PrintOptions>({ tab: 'dashboard', title: 'Document' });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleOpen = (e: CustomEvent<PrintOptions>) => {
      setOptions(e.detail || { tab: 'dashboard', title: 'Document' });
      setIsOpen(true);
      setCopied(false);
    };

    window.addEventListener('open-ios-print-modal' as any, handleOpen as EventListener);
    return () => {
      window.removeEventListener('open-ios-print-modal' as any, handleOpen as EventListener);
    };
  }, []);

  if (!isOpen) return null;

  // Build target URL for Safari with tab and autoprint parameter
  const getSafariTargetUrl = (withProtocolPrefix: boolean = false) => {
    const origin = window.location.origin;
    const pathname = window.location.pathname;
    const params = new URLSearchParams();
    if (options.tab) params.set('tab', options.tab);
    if (options.mode) params.set('mode', options.mode);
    params.set('autoprint', 'true');

    const fullUrl = `${origin}${pathname}?${params.toString()}`;
    return withProtocolPrefix ? `x-safari-${fullUrl}` : fullUrl;
  };

  const handleOpenInSafari = () => {
    const safariSchemeUrl = getSafariTargetUrl(true);
    const standardUrl = getSafariTargetUrl(false);

    // Try iOS 17+ scheme to jump out of standalone PWA to Safari
    try {
      window.location.href = safariSchemeUrl;
    } catch {
      window.open(standardUrl, '_blank');
    }

    // Safety fallback: if x-safari- doesn't switch after 1.5s, open standard tab
    setTimeout(() => {
      window.open(standardUrl, '_blank');
    }, 1500);
  };

  const handleShare = async () => {
    const standardUrl = getSafariTargetUrl(false);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `AmaREduDesk - ${options.title || 'Timetable'}`,
          text: `Print or view ${options.title || 'Timetable'} from AmaREduDesk`,
          url: standardUrl,
        });
      } catch {
        // User cancelled share
      }
    } else {
      handleCopy();
    }
  };

  const handleCopy = () => {
    const standardUrl = getSafariTargetUrl(false);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(standardUrl).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      });
    }
  };

  const handleTryDirectPrint = () => {
    try {
      window.print();
    } catch {
      // Ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-all duration-300 no-print animate-fade-in">
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 w-full max-w-md rounded-[2.5rem] p-6 shadow-2xl relative transition-all duration-300">
        
        {/* Close button */}
        <button
          onClick={() => setIsOpen(false)}
          className="absolute top-5 right-5 p-2 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-200 dark:shadow-none">
            <Printer size={22} />
          </div>
          <div>
            <h3 className="text-xl font-black text-gray-900 dark:text-white leading-tight">
              Print from iPhone
            </h3>
            <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
              {options.title || 'Timetable View'}
            </p>
          </div>
        </div>

        {/* Informative notice */}
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200/70 dark:border-amber-800/40 rounded-2xl p-3.5 mb-5 flex items-start gap-2.5">
          <Info size={18} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200 leading-relaxed">
            Apple restricts AirPrint inside Home Screen apps. Use one of the options below to open the print dialog or AirPrint sheet:
          </p>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          {/* Primary: Open in Safari */}
          <button
            onClick={handleOpenInSafari}
            className="w-full flex items-center justify-between p-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm shadow-xl shadow-indigo-100 dark:shadow-none transition-all active:scale-[0.98]"
          >
            <div className="flex items-center gap-3">
              <Compass size={20} />
              <div className="text-left">
                <div>Open in Safari to Print</div>
                <div className="text-[10px] font-medium text-indigo-100">Automatically launches AirPrint in Safari</div>
              </div>
            </div>
            <ExternalLink size={16} />
          </button>

          {/* Secondary: Share Sheet */}
          <button
            onClick={handleShare}
            className="w-full flex items-center justify-between p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-800 dark:text-gray-200 font-black text-sm border border-gray-200 dark:border-gray-700 transition-all active:scale-[0.98]"
          >
            <div className="flex items-center gap-3">
              <Share2 size={20} className="text-indigo-600 dark:text-indigo-400" />
              <div className="text-left">
                <div>Share / Save as PDF</div>
                <div className="text-[10px] font-medium text-gray-400 dark:text-gray-500">Opens iOS Share Sheet (AirPrint / Save to Files)</div>
              </div>
            </div>
          </button>

          {/* Tertiary: Copy Link */}
          <button
            onClick={handleCopy}
            className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-bold text-xs border border-gray-200 dark:border-gray-800 transition-all"
          >
            <div className="flex items-center gap-3">
              {copied ? (
                <Check size={18} className="text-emerald-500" />
              ) : (
                <Copy size={18} className="text-gray-400" />
              )}
              <span>{copied ? 'Link Copied to Clipboard!' : 'Copy Link to Paste in Safari'}</span>
            </div>
          </button>
        </div>

        {/* Done / Dismiss button */}
        <button
          onClick={() => setIsOpen(false)}
          className="mt-4 w-full py-3 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-bold text-xs hover:bg-gray-200 dark:hover:bg-gray-700 transition-all"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, ClipboardList, PartyPopper, X } from 'lucide-react';
import { fetchAllHostsInfo } from '../api/nodes';
import { CONF_ROUTE, CONF_STEPS } from './steps';

const POS_KEY = 'qs-conf-wizard-pos';
const DISMISSED_KEY = 'qs-conf-wizard-dismissed';
const POLL_MS = 10000;

const prefersReducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const readStore = (key) => {
    try { return localStorage.getItem(key); } catch (e) { return null; }
};
const writeStore = (key, value) => {
    try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, String(value));
    } catch (e) { /* localStorage unavailable */ }
};

// The backend reports "never set" as '_1' (etcd's not-found marker) or a placeholder address.
const UNSET = ['', '_1', '-1', '1.x.x.x', 'xxx.xxx.xxx.xxx'];
const isUnset = (value) => UNSET.includes(String(value ?? '').trim().toLowerCase());

// A running node is unconfigured while it is flagged configured=no / reset, or has no cluster address yet.
function hasUnconfiguredNode(info) {
    const all = info?.all || {};
    return (info?.ready || []).some((host) => {
        const cfg = all[host.name] || {};
        const flag = String(cfg.configured ?? '').toLowerCase();
        return flag === 'no' || flag === 'reset' || isUnset(String(cfg.cluster ?? '').split('/')[0]);
    });
}

// A bare word targets `[data-confwizard-id="word"]`; anything starting with a CSS selector
// character (#, ., [) is used as-is.
function resolveSelector(target) {
    if (!target) return null;
    return /^[#.[]/.test(target) ? target : `[data-confwizard-id="${target}"]`;
}

// Tracks the live position of the target element (for the spotlight) and, the first time it
// appears for a given step, scrolls it into view and moves keyboard focus onto it when it is a
// focusable control.
function useTargetRect(selector, active) {
    const [rect, setRect] = useState(null);
    const revealedSelectorRef = useRef(null);

    useEffect(() => {
        revealedSelectorRef.current = null;
        if (!active || !selector) {
            setRect(null);
            return;
        }
        let frame;
        const measure = () => {
            const raw = document.querySelector(selector);
            if (raw) {
                let el = raw;
                let r = raw.getBoundingClientRect();
                if (r.width === 0 && r.height === 0) {
                    // The real element is hidden (a <select> replaced by select2): spotlight its
                    // rendered widget instead, scoped to the same wrapper.
                    const widget = raw.parentElement?.querySelector('.select2-container, .select2-selection, [class*="select2"]')
                        || raw.nextElementSibling;
                    if (widget) {
                        el = widget;
                        r = widget.getBoundingClientRect();
                    }
                }
                setRect(r);
                if (revealedSelectorRef.current !== selector) {
                    revealedSelectorRef.current = selector;
                    el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
                    if (el === raw && el.matches('input, select, textarea, button, [tabindex]') && document.activeElement !== el) {
                        el.focus({ preventScroll: true });
                    }
                }
            } else {
                setRect(null);
            }
            frame = requestAnimationFrame(measure);
        };
        frame = requestAnimationFrame(measure);
        return () => cancelAnimationFrame(frame);
    }, [selector, active]);

    return rect;
}

const ConfWizard = () => {
    const [pos, setPos] = useState(() => {
        const saved = readStore(POS_KEY);
        return saved === null ? null : Number(saved);
    }); // null = wizard closed, CONF_STEPS.length = finished
    const [dismissed, setDismissed] = useState(() => readStore(DISMISSED_KEY) === '1');
    const [unconfigured, setUnconfigured] = useState(null); // null until the first answer from the node
    const firstAnswer = useRef(true);

    // Watch the node's state.
    useEffect(() => {
        let alive = true;
        let timer = null;
        const poll = async () => {
            try {
                const res = await fetchAllHostsInfo();
                if (alive && res.data) setUnconfigured(hasUnconfiguredNode(res.data));
            } catch (e) { /* node not answering: keep the last known state */ }
            if (alive) timer = setTimeout(poll, POLL_MS);
        };
        poll();
        return () => {
            alive = false;
            clearTimeout(timer);
        };
    }, []);

    useEffect(() => {
        if (unconfigured === null) return;
        const first = firstAnswer.current;
        firstAnswer.current = false;
        if (unconfigured) {
            if (pos === null && !dismissed) setPos(0);
        } else if (first) {
            // The node is already configured: drop any progress or dismissal left from an earlier visit.
            setPos(null);
            setDismissed(false);
        } else if (pos === null) {
            setDismissed(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [unconfigured]);

    useEffect(() => { writeStore(POS_KEY, pos); }, [pos]);
    useEffect(() => { writeStore(DISMISSED_KEY, dismissed ? '1' : null); }, [dismissed]);

    const isDone = pos !== null && pos >= CONF_STEPS.length;
    const isActive = pos !== null && !isDone;
    const current = isActive ? CONF_STEPS[pos] : null;
    const rect = useTargetRect(isActive ? resolveSelector(current.target) : null, isActive);

    // Take the app to the page the steps are on.
    useEffect(() => {
        if (isActive && window.location.hash !== CONF_ROUTE) window.location.hash = CONF_ROUTE;
    }, [isActive]);

    const close = () => {
        setPos(null);
        setDismissed(true);
    };
    const reopen = () => {
        setDismissed(false);
        setPos(0);
    };

    if (pos === null) {
        if (!unconfigured || !dismissed) return null;
        return (
            <button
                type="button"
                onClick={reopen}
                className="fixed bottom-6 right-6 z-[9994] flex items-center gap-2 rounded-full bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100"
                title="Resume node configuration"
            >
                <ClipboardList className="h-[18px] w-[18px]" />
                Configuration Wizard
            </button>
        );
    }

    if (isDone) {
        return (
            <>
                <div className="fixed inset-0 z-[9989] bg-gray-900/45" />
                <div className="fixed bottom-8 left-1/2 z-[9993] w-[calc(100%-2rem)] max-w-md -translate-x-1/2">
                    <div className="overflow-hidden rounded-xl border border-border bg-surface p-6 text-center shadow-xl">
                        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                            <PartyPopper className="h-6 w-6" />
                        </div>
                        <h3 className="text-lg font-semibold text-gray-800">Node configuration complete</h3>
                        <p className="mt-1 text-sm text-gray-500">You have walked through every step of the configuration wizard.</p>
                        <div className="mt-5 flex justify-center">
                            <button
                                type="button"
                                onClick={close}
                                className="flex items-center gap-1.5 rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                            >
                                <Check className="h-4 w-4" /> Close
                            </button>
                        </div>
                    </div>
                </div>
            </>
        );
    }

    return (
        <>
            <Spotlight rect={rect} />
            <div className="fixed inset-x-0 bottom-0 z-[9993] border-t border-border bg-surface shadow-xl">
                <div className="flex items-center gap-2.5 px-3 py-2">
                    <span
                        className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md bg-brand-50 font-mono text-xs font-semibold text-brand-600"
                        title={`Step ${pos + 1} of ${CONF_STEPS.length}`}
                    >
                        {pos + 1}
                    </span>
                    <p className="min-w-0 flex-1 text-sm font-medium leading-snug text-gray-800 line-clamp-2">{current.text}</p>
                    <button
                        type="button"
                        onClick={() => setPos((i) => Math.max(i - 1, 0))}
                        disabled={pos === 0}
                        className="flex flex-shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <ChevronLeft className="h-4 w-4" /> <span className="hidden sm:inline">Previous</span>
                    </button>
                    <div className="hidden h-1.5 w-20 flex-shrink-0 overflow-hidden rounded-full bg-gray-200 sm:block">
                        <div
                            className="h-full rounded-full bg-brand-500 transition-[width] duration-150 motion-reduce:transition-none"
                            style={{ width: `${((pos + 1) / CONF_STEPS.length) * 100}%` }}
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => setPos((i) => i + 1)}
                        className="flex flex-shrink-0 items-center gap-1 rounded-md bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700"
                    >
                        {pos === CONF_STEPS.length - 1 ? 'Finish' : 'Next'} <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                        type="button"
                        onClick={close}
                        className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                        title="Close"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            </div>
        </>
    );
};

const Spotlight = ({ rect }) => {
    if (!rect) {
        // The target is not on screen right now: just dim everything.
        return <div className="fixed inset-0 z-[9989] bg-gray-900/45 pointer-events-none transition-opacity motion-reduce:transition-none" />;
    }

    const pad = 8;
    const top = rect.top - pad;
    const left = rect.left - pad;
    const bottom = rect.bottom + pad;
    const right = rect.right + pad;

    const dim = 'fixed z-[9989] bg-gray-900/45 pointer-events-none transition-all duration-150 motion-reduce:transition-none';

    return (
        <>
            <div className={dim} style={{ top: 0, left: 0, right: 0, height: Math.max(top, 0) }} />
            <div className={dim} style={{ top: bottom, left: 0, right: 0, bottom: 0 }} />
            <div className={dim} style={{ top, left: 0, width: Math.max(left, 0), height: bottom - top }} />
            <div className={dim} style={{ top, left: right, right: 0, height: bottom - top }} />
            <div
                className="fixed z-[9990] rounded-lg ring-4 ring-brand-500 transition-all duration-150 motion-reduce:transition-none"
                style={{ top, left, width: right - left, height: bottom - top, pointerEvents: 'none' }}
            />
        </>
    );
};

export default ConfWizard;

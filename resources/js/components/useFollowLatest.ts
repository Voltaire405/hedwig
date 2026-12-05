import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';

// Zoom and sub-pixel rounding leave the bottom of a list a pixel or two short of its scroll height.
const AT_END_TOLERANCE = 8;

export function isAtEnd(element: HTMLElement) {
    return element.scrollHeight - element.scrollTop - element.clientHeight <= AT_END_TOLERANCE;
}

// Keeps a list of Mensajes at its end when the Usuario sends, and when something arrives while they
// were already there; otherwise leaves them where they are reading (HU-02 (11)).
export function useFollowLatest(list: RefObject<HTMLElement | null>, latest: unknown, { startAtEnd = true } = {}) {
    const wasAtEnd = useRef(startAtEnd);
    const sending = useRef(false);
    const measured = useRef(false);

    useLayoutEffect(() => {
        const element = list.current;
        if (element && !measured.current) {
            measured.current = true;
            wasAtEnd.current ||= isAtEnd(element);
        }
        if (element && (sending.current || wasAtEnd.current)) {
            element.scrollTop = element.scrollHeight;
            wasAtEnd.current = true;
        }
        sending.current = false;
    }, [latest, list]);

    const onScroll = useCallback((element: HTMLElement) => {
        wasAtEnd.current = isAtEnd(element);
    }, []);

    const followSend = useCallback(() => {
        sending.current = true;
    }, []);

    return { onScroll, followSend };
}

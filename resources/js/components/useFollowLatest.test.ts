import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useFollowLatest } from './useFollowLatest';

function scrollable({
    scrollHeight,
    clientHeight,
    scrollTop,
}: {
    scrollHeight: number;
    clientHeight: number;
    scrollTop: number;
}) {
    const element = document.createElement('ol');
    Object.defineProperty(element, 'scrollHeight', { configurable: true, value: scrollHeight });
    Object.defineProperty(element, 'clientHeight', { configurable: true, value: clientHeight });
    element.scrollTop = scrollTop;

    return element;
}

function grow(element: HTMLElement, scrollHeight: number) {
    Object.defineProperty(element, 'scrollHeight', { configurable: true, value: scrollHeight });
}

function mount(element: HTMLElement, options?: { startAtEnd?: boolean }) {
    return renderHook(({ latest }) => useFollowLatest({ current: element }, latest, options), {
        initialProps: { latest: 'a' },
    });
}

describe('HU-02 (11)', () => {
    it('opens a Conversación at its latest Mensaje', () => {
        const list = scrollable({ scrollHeight: 1000, clientHeight: 200, scrollTop: 0 });
        mount(list);

        expect(list.scrollTop).toBe(1000);
    });

    it('takes the Usuario reading older Mensajes to the end when they send', () => {
        const list = scrollable({ scrollHeight: 1000, clientHeight: 200, scrollTop: 0 });
        const follow = mount(list);
        list.scrollTop = 100;
        follow.result.current.onScroll(list);

        follow.result.current.followSend();
        grow(list, 1100);
        follow.rerender({ latest: 'b' });

        expect(list.scrollTop).toBe(1100);
    });

    it('leaves the Usuario reading older Mensajes in place when the other participant writes', () => {
        const list = scrollable({ scrollHeight: 1000, clientHeight: 200, scrollTop: 0 });
        const follow = mount(list);
        list.scrollTop = 100;
        follow.result.current.onScroll(list);

        grow(list, 1100);
        follow.rerender({ latest: 'b' });

        expect(list.scrollTop).toBe(100);
    });

    it('follows what the other participant writes when the Usuario was already at the end', () => {
        const list = scrollable({ scrollHeight: 1000, clientHeight: 200, scrollTop: 0 });
        const follow = mount(list);
        follow.result.current.onScroll(list);

        grow(list, 1100);
        follow.rerender({ latest: 'b' });

        expect(list.scrollTop).toBe(1100);
    });

    it('keeps a Hilo opened at its start until the Usuario sends', () => {
        const thread = scrollable({ scrollHeight: 1000, clientHeight: 200, scrollTop: 0 });
        const follow = mount(thread, { startAtEnd: false });
        expect(thread.scrollTop).toBe(0);

        grow(thread, 1100);
        follow.rerender({ latest: 'b' });
        expect(thread.scrollTop).toBe(0);

        follow.result.current.followSend();
        grow(thread, 1200);
        follow.rerender({ latest: 'c' });
        expect(thread.scrollTop).toBe(1200);
    });
});

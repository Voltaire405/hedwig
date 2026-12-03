import { createInertiaApp, router } from '@inertiajs/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { liveOptions } from './live';

function showTab(visible: boolean) {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => !visible });
    document.dispatchEvent(new Event('visibilitychange'));
}

const channel = { name: 'users.1', type: 'private' };

// A page with one live prop, as every page has with the unread dot.
const page = {
    component: 'Home',
    props: { errors: {}, hasUnread: false },
    url: '/',
    version: null,
    flash: {},
    rememberedState: {},
    rescuedProps: [],
    liveProps: { hasUnread: { listeners: [{ channel, events: ['MessageSent'] }] } },
};

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('live reloads', () => {
    it('HU-05 (4, 11): wait while the tab is hidden and run once it is back in view', async () => {
        let arrive: ((payload: unknown) => void) | undefined;
        const transport = {
            subscribe: (_channel: unknown, _event: string, handler: (payload: unknown) => void) => {
                arrive = handler;
                return () => {};
            },
        };
        const reload = vi.spyOn(router, 'reload').mockImplementation(() => {});
        document.body.innerHTML = '<div id="app"></div>';
        await createInertiaApp({
            page,
            resolve: () => () => null,
            live: { transport, ...liveOptions },
        });
        await vi.waitFor(() => expect(arrive).toBeDefined());
        vi.useFakeTimers();

        showTab(false);
        arrive?.({});
        await vi.advanceTimersByTimeAsync(10_000);
        expect(reload).not.toHaveBeenCalled();

        showTab(true);
        await vi.advanceTimersByTimeAsync(10_000);
        expect(reload).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ only: ['hasUnread'] }));
    });
});

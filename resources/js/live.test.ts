import { createInertiaApp, router } from '@inertiajs/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { isLiveReload, liveOptions } from './live';

function showTab(visible: boolean) {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => !visible });
    document.dispatchEvent(new Event('visibilitychange'));
}

const channel = { name: 'users.1', type: 'private' };

const pageWithUnreadDot = {
    component: 'Home',
    props: { errors: {}, hasUnread: false, messages: [] },
    url: '/',
    version: null,
    flash: {},
    rememberedState: {},
    rescuedProps: [],
    liveProps: {
        hasUnread: { listeners: [{ channel, events: ['MessageSent'] }] },
        messages: { listeners: [{ channel, events: ['MessageSent'] }] },
    },
};

afterEach(() => {
    Reflect.deleteProperty(document, 'hidden');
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
            page: pageWithUnreadDot,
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
        expect(reload).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ only: ['hasUnread', 'messages'] }));

        reload.mockRestore();
        const visits: Parameters<typeof isLiveReload>[0][] = [];
        const stop = router.on('before', ({ detail: { visit } }) => {
            visits.push(visit);

            return false;
        });
        arrive?.({});
        await vi.advanceTimersByTimeAsync(10_000);
        router.reload({ only: ['messages'] });
        stop();

        expect(visits.map(isLiveReload)).toEqual([true, false]);
    });
});

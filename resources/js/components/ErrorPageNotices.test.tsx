import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ErrorPage from '@/pages/Error';

const live = vi.hoisted(() => ({ handler: null as ((event: { detail: { payload: unknown } }) => void) | null }));

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ props: { auth: { user: { id: 1 } } } }),
    router: {
        visit: vi.fn(),
        on: (_event: string, handler: typeof live.handler) => {
            live.handler = handler;
            return () => {};
        },
    },
}));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('Error page', () => {
    it('HU-09 (1): a tab left on an error page still notifies', () => {
        const shown = vi.fn();
        class FakeNotification {
            static permission = 'granted';
            constructor(title: string) {
                shown(title);
            }
        }
        vi.stubGlobal('Notification', FakeNotification);
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
        render(<ErrorPage error={{ status: 404, message: 'Not Found' }} />);

        live.handler?.({
            detail: { payload: { conversation_id: 7, sender_id: 2, sender_name: 'Luis Gómez', excerpt: 'Hola' } },
        });

        expect(shown).toHaveBeenCalledWith('Luis Gómez');
    });
});

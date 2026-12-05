import { cleanup, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ErrorPage from '@/pages/Error';

type LiveHandler = (event: { detail: { payload: unknown } }) => void;

const live = vi.hoisted(() => ({ handlers: new Set<LiveHandler>() }));

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
    usePage: () => ({
        url: '/no-existe',
        props: {
            name: 'Hedwig',
            auth: { user: { id: 1, name: 'Ana Pérez' } },
            can: { createUser: false },
            notificationPrompt: false,
        },
    }),
    router: {
        visit: vi.fn(),
        on: (_event: string, handler: LiveHandler) => {
            live.handlers.add(handler);
            return () => live.handlers.delete(handler);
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

        for (const handler of live.handlers) {
            handler({
                detail: { payload: { conversation_id: 7, sender_id: 2, sender_name: 'Luis Gómez', excerpt: 'Hola' } },
            });
        }

        expect(shown.mock.calls).toEqual([['Luis Gómez']]);
    });
});

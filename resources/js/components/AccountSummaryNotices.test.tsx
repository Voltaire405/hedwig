import { cleanup, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useMessageNotices } from '@/components/useMessageNotices';
import CreateAccount from '@/pages/Users/Create';

const account = {
    name: 'Carmen Ruiz',
    email: 'carmen@hedwig.test',
    role: 'employee',
    password: 'una-contrasena',
    login_url: 'http://localhost/login',
};

// The router stays real: what holds the click back is the summary vetoing Inertia's own visits.
vi.mock('@inertiajs/react', async (importActual) => ({
    ...(await importActual<typeof import('@inertiajs/react')>()),
    usePage: () => ({ props: { auth: { user: { id: 1 } } }, flash: { account } }),
    Form: () => null,
}));

vi.mock('@/layouts/AppLayout', () => ({
    default: function Layout({ children }: { children: ReactNode }) {
        useMessageNotices();

        return children;
    },
}));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('Account summary', () => {
    it('HU-09 (4): a notice click brings Hedwig forward without leaving the open summary', () => {
        const shown: { onclick: (() => void) | null }[] = [];
        class FakeNotification {
            static permission = 'granted';
            onclick: (() => void) | null = null;
            close = () => {};
            constructor() {
                shown.push(this);
            }
        }
        vi.stubGlobal('Notification', FakeNotification);
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
        const focus = vi.spyOn(window, 'focus').mockImplementation(() => {});
        const visits: { url: string; cancelled: boolean }[] = [];
        const record = (event: Event) => {
            const { visit } = (event as CustomEvent<{ visit: { url: URL } }>).detail;
            visits.push({ url: visit.url.pathname, cancelled: event.defaultPrevented });
        };
        const view = render(<CreateAccount />);
        // Added after the summary's own listener, so it sees what that one decided.
        document.addEventListener('inertia:before', record);
        document.dispatchEvent(
            new CustomEvent('inertia:live', {
                detail: { payload: { conversation_id: 7, sender_id: 2, sender_name: 'Luis Gómez', excerpt: 'Hola' } },
            }),
        );

        shown[0].onclick?.();

        expect(focus).toHaveBeenCalledOnce();
        expect(visits).toEqual([{ url: '/conversations/7', cancelled: true }]);
        expect(view.getByRole('dialog')).toBeTruthy();
        document.removeEventListener('inertia:before', record);
    });
});

import { cleanup, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ErrorPage from '@/pages/Error';

const page = vi.hoisted(() => ({
    url: '/no-existe',
    props: {} as Record<string, unknown>,
}));

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ href, method, children }: { href: string; method?: string; children: ReactNode }) => (
        <a href={href} data-method={method}>
            {children}
        </a>
    ),
    usePage: () => page,
    router: { on: () => () => {} },
}));

const signedIn = {
    name: 'Hedwig',
    auth: { user: { id: 1, name: 'Ana Pérez', email: 'ana@hedwig.test', role: 'employee' } },
    can: { createUser: false },
    notificationPrompt: false,
    hasUnread: false,
};

function open(url: string, props: Record<string, unknown>) {
    page.url = url;
    page.props = props;

    return render(<ErrorPage error={{ status: 404, message: 'Not Found' }} />);
}

afterEach(cleanup);

describe('Error page', () => {
    it('autenticacion HU-04 (3): with the session open it shows the navigation and the logout', () => {
        const view = open('/no-existe', signedIn);

        expect(view.getByRole('navigation', { name: 'Secciones' })).toBeTruthy();
        const logout = view.getByText('Cerrar sesión').closest('a');
        expect(logout?.getAttribute('href')).toBe('/logout');
        // A plain visit to that address gets the error page again instead of signing out.
        expect(logout?.getAttribute('data-method')).toBe('delete');
        expect(view.getByText('Not Found')).toBeTruthy();
    });

    it('autenticacion HU-05 (6): with the session open it offers the password change', () => {
        const view = open('/no-existe', signedIn);

        expect(view.getByText('Cambiar contraseña').closest('a')?.getAttribute('href')).toBe('/password/edit');
    });

    it.each(['/', '/conversations'])('an error at %s is not covered by a list the page never received', (url) => {
        const view = open(url, signedIn);

        expect(view.queryByText('Aún no tienes Conversaciones')).toBeNull();
        // jsdom applies no stylesheet: `hidden` is what takes the message off a narrow screen.
        expect(view.getByText('Not Found').closest('.hidden')).toBeNull();
    });

    it('autenticacion HU-04 (3): without a session it shows the error alone', () => {
        const view = open('/no-existe', { ...signedIn, auth: { user: null } });

        expect(view.queryByRole('navigation')).toBeNull();
        expect(view.queryByText('Cerrar sesión')).toBeNull();
        expect(view.queryByText('Cambiar contraseña')).toBeNull();
        expect(view.getByText('Not Found')).toBeTruthy();
    });
});

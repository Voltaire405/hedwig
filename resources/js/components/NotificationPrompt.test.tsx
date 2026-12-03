import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import NotificationPrompt from './NotificationPrompt';

const page = { props: { notificationPrompt: true } };

vi.mock('@inertiajs/react', () => ({
    usePage: () => page,
    router: { delete: vi.fn() },
}));

let permissionStatus: EventTarget & { state: PermissionState; onchange: (() => void) | null };

function grantPermission(permission: NotificationPermission) {
    vi.stubGlobal('Notification', { permission, requestPermission: vi.fn() });
}

beforeEach(() => {
    page.props.notificationPrompt = true;
    permissionStatus = Object.assign(new EventTarget(), { state: 'prompt' as PermissionState, onchange: null });
    vi.stubGlobal('navigator', { permissions: { query: vi.fn().mockResolvedValue(permissionStatus) } });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('NotificationPrompt', () => {
    it('HU-08 (1): invites to activate notifications when undecided', async () => {
        grantPermission('default');
        render(<NotificationPrompt />);

        expect(await screen.findByRole('button', { name: 'Activar notificaciones' })).toBeTruthy();
    });

    it('HU-08 (5): tells how to unblock them when blocked', async () => {
        grantPermission('denied');
        render(<NotificationPrompt />);

        expect(await screen.findByText(/están bloqueadas/)).toBeTruthy();
    });

    it('HU-08 (3): shows nothing once granted', async () => {
        grantPermission('granted');
        const { container } = render(<NotificationPrompt />);
        await act(async () => {});

        expect(container.innerHTML).toBe('');
    });

    it('HU-08 (3): hides the blocked notice when the user allows them later from the browser', async () => {
        grantPermission('denied');
        render(<NotificationPrompt />);
        await screen.findByText(/están bloqueadas/);

        grantPermission('granted');
        await act(async () => permissionStatus.dispatchEvent(new Event('change')));

        expect(screen.queryByText(/están bloqueadas/)).toBeNull();
    });

    it('HU-08 (4): shows nothing once dismissed in this session', async () => {
        grantPermission('default');
        page.props.notificationPrompt = false;
        const { container } = render(<NotificationPrompt />);
        await act(async () => {});

        expect(container.innerHTML).toBe('');
    });

    it('HU-08 (8): shows nothing when the browser has no notifications', async () => {
        const { container } = render(<NotificationPrompt />);
        await act(async () => {});

        expect(container.innerHTML).toBe('');
    });
});

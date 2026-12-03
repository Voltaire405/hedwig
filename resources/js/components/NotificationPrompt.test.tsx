import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import NotificationPrompt from './NotificationPrompt';

const page = { props: { notificationPrompt: true } };
const deleteRequest = vi.hoisted(() => vi.fn());

vi.mock('@inertiajs/react', () => ({
    usePage: () => page,
    router: { delete: deleteRequest },
}));

let permissionStatus: EventTarget & { state: PermissionState; onchange: (() => void) | null };

function stubNotification(permission: NotificationPermission) {
    const requestPermission = vi.fn<() => Promise<NotificationPermission>>();
    vi.stubGlobal('Notification', { permission, requestPermission });

    return requestPermission;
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
        stubNotification('default');
        render(<NotificationPrompt />);

        expect(await screen.findByRole('button', { name: 'Activar notificaciones' })).toBeTruthy();
    });

    it('HU-08 (2): asks the browser for permission only when the user presses the button', async () => {
        const requestPermission = stubNotification('default');
        render(<NotificationPrompt />);
        const button = await screen.findByRole('button', { name: 'Activar notificaciones' });
        expect(requestPermission).not.toHaveBeenCalled();

        await act(async () => fireEvent.click(button));

        expect(requestPermission).toHaveBeenCalledOnce();
    });

    it('HU-08 (3): the invitation goes away when the user accepts', async () => {
        stubNotification('default').mockResolvedValue('granted');
        const { container } = render(<NotificationPrompt />);
        const button = await screen.findByRole('button', { name: 'Activar notificaciones' });

        await act(async () => fireEvent.click(button));

        expect(container.innerHTML).toBe('');
    });

    it('HU-08 (5): tells how to unblock them when blocked', async () => {
        stubNotification('denied');
        render(<NotificationPrompt />);

        expect(await screen.findByText(/están bloqueadas/)).toBeTruthy();
    });

    it('HU-08 (3): shows nothing once granted', async () => {
        stubNotification('granted');
        const { container } = render(<NotificationPrompt />);
        await act(async () => {});

        expect(container.innerHTML).toBe('');
    });

    it('HU-08 (3): hides the blocked notice when the user allows them later from the browser', async () => {
        stubNotification('denied');
        render(<NotificationPrompt />);
        await screen.findByText(/están bloqueadas/);

        stubNotification('granted');
        await act(async () => permissionStatus.dispatchEvent(new Event('change')));

        expect(screen.queryByText(/están bloqueadas/)).toBeNull();
    });

    it('HU-08 (4): closing the invitation dismisses it on the server', async () => {
        stubNotification('default');
        render(<NotificationPrompt />);

        fireEvent.click(await screen.findByRole('button', { name: 'Cerrar' }));

        expect(deleteRequest).toHaveBeenCalledWith('/notification-prompt', expect.anything());
    });

    it('HU-08 (4): shows nothing once dismissed in this session', async () => {
        stubNotification('default');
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

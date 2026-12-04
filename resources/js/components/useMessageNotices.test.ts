import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useMessageNotices, type MessageSent } from './useMessageNotices';

const me = 1;
const inertia = vi.hoisted(() => ({
    live: null as ((event: { detail: { payload: unknown } }) => void) | null,
    stopListening: vi.fn(),
    visit: vi.fn(),
}));

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ props: { auth: { user: { id: 1 } } } }),
    router: {
        visit: inertia.visit,
        on: (_event: string, handler: typeof inertia.live) => {
            inertia.live = handler;
            return inertia.stopListening;
        },
    },
}));

type Shown = { title: string; options: NotificationOptions; onclick: (() => void) | null; close: () => void };
let shown: Shown[];

function stubNotification(permission: NotificationPermission) {
    class FakeNotification {
        static permission = permission;
        onclick: (() => void) | null = null;
        close = vi.fn();
        constructor(
            public title: string,
            public options: NotificationOptions,
        ) {
            shown.push(this);
        }
    }
    vi.stubGlobal('Notification', FakeNotification);

    return FakeNotification;
}

function hideTab(hidden: boolean) {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: hidden ? 'hidden' : 'visible' });
}

const luisWrites: MessageSent = {
    conversation_id: 7,
    message_id: 31,
    sender_id: 2,
    sender_name: 'Luis Gómez',
    excerpt: '¿Revisas el informe?',
};

function arrives(payload: MessageSent) {
    inertia.live?.({ detail: { payload } });
}

beforeEach(() => {
    shown = [];
    inertia.live = null;
    hideTab(true);
    stubNotification('granted');
    vi.spyOn(window, 'focus').mockImplementation(() => {});
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    inertia.visit.mockReset();
    inertia.stopListening.mockReset();
});

describe('useMessageNotices', () => {
    it('HU-09 (1, 3): shows the sender and the start of the text when the tab is hidden', () => {
        renderHook(() => useMessageNotices());

        arrives(luisWrites);

        expect(shown).toHaveLength(1);
        expect(shown[0].title).toBe('Luis Gómez');
        expect(shown[0].options.body).toBe('¿Revisas el informe?');
    });

    it('HU-09 (1): shows nothing while the tab is in view', () => {
        hideTab(false);
        renderHook(() => useMessageNotices());

        arrives(luisWrites);

        expect(shown).toHaveLength(0);
    });

    it('HU-09 (2): a Respuesta gets a notice like a Mensaje', () => {
        renderHook(() => useMessageNotices());

        arrives({
            ...luisWrites,
            excerpt: 'Esta tarde',
            thread: { parent_id: 3, replies: 1, last_reply_at: '2026-12-03T10:00:00Z' },
        });

        expect(shown[0].options.body).toBe('Esta tarde');
    });

    it('HU-09 (4): clicking a Mensaje notice brings Hedwig forward on that Conversación', () => {
        renderHook(() => useMessageNotices());
        arrives(luisWrites);

        shown[0].onclick?.();

        expect(window.focus).toHaveBeenCalledOnce();
        expect(inertia.visit).toHaveBeenCalledWith('/conversations/7', { preserveState: false, preserveScroll: false });
        expect(shown[0].close).toHaveBeenCalledOnce();
    });

    it('HU-09 (4): clicking the notice of a Respuesta also opens its Hilo', () => {
        renderHook(() => useMessageNotices());
        arrives({ ...luisWrites, thread: { parent_id: 3, replies: 1, last_reply_at: '2026-12-03T10:00:00Z' } });

        shown[0].onclick?.();

        expect(inertia.visit).toHaveBeenCalledWith('/conversations/7?thread=3', {
            preserveState: false,
            preserveScroll: false,
        });
    });

    it('HU-09 (4): a click on the Conversación already open keeps what was being written there', () => {
        window.history.replaceState(null, '', '/conversations/7');
        renderHook(() => useMessageNotices());
        arrives(luisWrites);

        shown[0].onclick?.();

        expect(inertia.visit).toHaveBeenCalledWith('/conversations/7', { preserveState: true, preserveScroll: true });
        window.history.replaceState(null, '', '/');
    });

    it('HU-09 (8): never notifies of the Usuario’s own Mensajes', () => {
        renderHook(() => useMessageNotices());

        arrives({ ...luisWrites, sender_id: me });

        expect(shown).toHaveLength(0);
    });

    it('HU-08 (3): notifies from the moment the permission is granted, without reloading', () => {
        stubNotification('default');
        renderHook(() => useMessageNotices());
        arrives(luisWrites);
        expect(shown).toHaveLength(0);

        stubNotification('granted');
        arrives(luisWrites);

        expect(shown).toHaveLength(1);
    });

    it('HU-08 (5): shows nothing when the notifications are blocked', () => {
        stubNotification('denied');
        renderHook(() => useMessageNotices());

        arrives(luisWrites);

        expect(shown).toHaveLength(0);
    });

    it('HU-08 (8): does nothing in a browser without notifications', () => {
        delete (window as { Notification?: unknown }).Notification;
        renderHook(() => useMessageNotices());

        expect(() => arrives(luisWrites)).not.toThrow();
    });

    it('stops listening when the layout goes away', () => {
        const { unmount } = renderHook(() => useMessageNotices());

        unmount();

        expect(inertia.stopListening).toHaveBeenCalledOnce();
    });
});

import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useReadConfirmation } from './useReadConfirmation';

const { reload, before } = vi.hoisted(() => ({
    reload: vi.fn(),
    before: new Set<(event: unknown) => void>(),
}));

vi.mock('@inertiajs/react', () => ({
    router: {
        reload,
        on: (_type: string, listener: (event: unknown) => void) => {
            before.add(listener);

            return () => before.delete(listener);
        },
    },
}));

let wide = true;
const screenChanges = new Set<() => void>();

beforeEach(() => {
    wide = true;
    window.history.replaceState(null, '', '/conversations/2');
    vi.stubGlobal('matchMedia', () => ({
        get matches() {
            return wide;
        },
        addEventListener: (_type: string, listener: () => void) => screenChanges.add(listener),
        removeEventListener: (_type: string, listener: () => void) => screenChanges.delete(listener),
    }));
});

afterEach(() => {
    reload.mockReset();
    before.clear();
    screenChanges.clear();
    Reflect.deleteProperty(document, 'hidden');
    vi.unstubAllGlobals();
});

function showTab(visible: boolean) {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => !visible });
    document.dispatchEvent(new Event('visibilitychange'));
}

type Shown = Parameters<typeof useReadConfirmation>[0];

const conversation: Shown = {
    conversationId: 2,
    lastMessageId: 40,
    leftUnread: { messages: true, replies: false },
};

const thread: Shown = {
    conversationId: 2,
    threadId: 9,
    lastMessageId: 40,
    lastReplyId: 55,
    leftUnread: { messages: true, replies: true },
};

const confirm = (shown: Shown) => renderHook((props) => useReadConfirmation(props), { initialProps: shown });

const confirmed = () => reload.mock.calls.map(([options]) => options.headers);

function request(url: string, { live = true, only = ['messages', 'thread', 'conversations'] } = {}) {
    const visit = {
        url: new URL(url, window.location.href),
        async: true,
        preserveErrors: live,
        only,
        headers: {} as Record<string, string>,
    };
    before.forEach((listener) => listener({ detail: { visit } }));

    return visit.headers;
}

describe('confirming what the page shows', () => {
    it('HU-05 (3): names the last Mensaje shown', () => {
        confirm(conversation);

        expect(reload).toHaveBeenCalledExactlyOnceWith({
            only: ['conversations'],
            headers: { 'X-Conversation-Read-Up-To': '40' },
        });
    });

    it('HU-05 (3): asks nothing when nothing is left unread', () => {
        confirm({ ...conversation, leftUnread: { messages: false, replies: false } });

        expect(reload).not.toHaveBeenCalled();
    });

    it('HU-05 (3, 10): waits until a tab opened out of view is looked at', () => {
        showTab(false);
        window.history.replaceState(null, '', '/conversations/2?thread=9');
        confirm(thread);
        expect(reload).not.toHaveBeenCalled();

        showTab(true);
        expect(confirmed()).toEqual([{ 'X-Conversation-Read-Up-To': '40', 'X-Thread-Read-Up-To': '55' }]);
    });

    it('HU-05 (4, 10): leaves the Conversación unread under a Hilo that covers it', () => {
        wide = false;
        window.history.replaceState(null, '', '/conversations/2?thread=9');
        confirm(thread);
        expect(confirmed()).toEqual([{ 'X-Thread-Read-Up-To': '55' }]);

        wide = true;
        screenChanges.forEach((listener) => listener());
        expect(confirmed()).toContainEqual({ 'X-Conversation-Read-Up-To': '40', 'X-Thread-Read-Up-To': '55' });
    });

    it('HU-05 (4): confirms again once a later Mensaje is shown', () => {
        const hook = confirm(conversation);
        hook.rerender({ ...conversation, lastMessageId: 41 });

        expect(confirmed()).toEqual([{ 'X-Conversation-Read-Up-To': '40' }, { 'X-Conversation-Read-Up-To': '41' }]);
    });

    it('HU-05 (3): confirms nothing once the address is no longer the page shown', () => {
        window.history.replaceState(null, '', '/conversations');
        confirm(conversation);

        expect(reload).not.toHaveBeenCalled();
    });
});

describe('a live reload of a page in view', () => {
    const settled = { ...conversation, leftUnread: { messages: false, replies: false } };

    it('HU-05 (4): marks what it brings', () => {
        confirm(settled);

        expect(request('/conversations/2')).toEqual({ 'X-Conversation-Read-Up-To': String(Number.MAX_SAFE_INTEGER) });
    });

    it('HU-05 (4, 11): marks only the Hilo when it covers the Conversación', () => {
        wide = false;
        window.history.replaceState(null, '', '/conversations/2?thread=9');
        confirm({ ...thread, leftUnread: { messages: false, replies: false } });

        expect(request('/conversations/2?thread=9')).toEqual({
            'X-Thread-Read-Up-To': String(Number.MAX_SAFE_INTEGER),
        });
    });

    it('HU-05 (4, 10): marks only what it asks for', () => {
        window.history.replaceState(null, '', '/conversations/2?thread=9');
        confirm({ ...thread, leftUnread: { messages: false, replies: false } });

        expect(request('/conversations/2?thread=9', { only: ['messages'] })).toEqual({
            'X-Conversation-Read-Up-To': String(Number.MAX_SAFE_INTEGER),
        });
        expect(request('/conversations/2?thread=9', { only: ['thread'] })).toEqual({
            'X-Thread-Read-Up-To': String(Number.MAX_SAFE_INTEGER),
        });
    });

    it('HU-05 (3): any other request marks nothing, so leaving before it answers loses nothing', () => {
        confirm(settled);

        expect(request('/conversations/2', { live: false })).toEqual({});
        expect(request('/conversations/3')).toEqual({});
    });
});

import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { reopenOnPageshow } from '../otherDocument';
import type { Message } from './MessageItem';
import { MessagesWithUnread } from './MessagesWithUnread';

type Handler = (event: { detail: { page?: { url: string }; payload?: unknown } }) => void;

const inertia = vi.hoisted(() => {
    const listeners = new Map<string, Set<Handler>>();
    const emit = (name: string, detail: Parameters<Handler>[0]['detail']) =>
        listeners.get(name)?.forEach((handler) => handler({ detail }));

    return {
        replaceProp: vi.fn(),
        url: '/conversations/2',
        on: (name: string, handler: Handler) => {
            const handlers = listeners.get(name) ?? new Set<Handler>();
            listeners.set(name, handlers.add(handler));
            return () => handlers.delete(handler);
        },
        navigate(url: string) {
            this.url = url;
            emit('navigate', { page: { url } });
            emit('success', { page: { url } });
        },
        // A visit that replaces the history entry, as going back to a Conversación does, emits no `navigate`.
        replaceVisit(url: string) {
            this.url = url;
            emit('success', { page: { url } });
        },
        arrive: (payload: unknown) => emit('live', { payload }),
    };
});
const { replaceProp } = inertia;

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ url: inertia.url }),
    router: { replaceProp: inertia.replaceProp, on: inertia.on, cancelAll: vi.fn(), visit: vi.fn() },
}));

afterEach(() => {
    cleanup();
    inertia.navigate('/');
    inertia.url = '/conversations/2';
    replaceProp.mockClear();
    showTab('visible');
});

function showTab(state: 'visible' | 'hidden') {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
    act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
    });
}

const viewerId = 1;
const otherId = 2;

function reply(id: number, senderId = otherId): Message {
    return {
        id,
        body: `Respuesta ${id}`,
        attachments: [],
        sender: { id: senderId, name: 'Ana Pérez', email: 'ana@hedwig.test' },
        sent_at: '2026-12-03T10:00:00Z',
        thread: null,
    };
}

function hilo(replies: Message[], firstUnreadId: number | null) {
    return (
        <ol>
            <MessagesWithUnread
                messages={replies}
                firstUnreadId={firstUnreadId}
                viewerId={viewerId}
                conversationId={2}
                threadId={9}
            />
        </ol>
    );
}

const follows = (earlier: Node, later: Node) =>
    Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING);

const highlighted = (id: number) => screen.getByText(`Respuesta ${id}`).closest('li')?.hasAttribute('data-unread');

describe('MessagesWithUnread in a Hilo', () => {
    it('HU-07 (5): puts the «Nuevo» line before the first Respuesta No leída', () => {
        render(hilo([reply(10), reply(11)], 11));

        const line = screen.getByText('Nuevo');
        expect(follows(screen.getByText('Respuesta 10'), line)).toBe(true);
        expect(follows(line, screen.getByText('Respuesta 11'))).toBe(true);
    });

    it('HU-07 (5): shows no line and no highlight when nothing is No leído', () => {
        render(hilo([reply(10)], null));

        expect(screen.queryByText('Nuevo')).toBeNull();
        expect(highlighted(10)).toBe(false);
    });

    it('HU-07 (5): highlights the Respuestas No leídas and not the ones already read', () => {
        render(hilo([reply(10), reply(11), reply(12)], 11));

        expect([highlighted(10), highlighted(11), highlighted(12)]).toEqual([false, true, true]);
    });

    it("HU-07 (5): never highlights the Usuario's own Respuestas", () => {
        render(hilo([reply(10), reply(11, viewerId), reply(12)], 10));

        expect(highlighted(11)).toBe(false);
    });

    it('HU-07 (5): keeps the line and highlight as they were when the Hilo opened', () => {
        const { rerender } = render(hilo([reply(10)], 10));

        rerender(hilo([reply(10), reply(11)], null));

        expect(screen.getByText('Nuevo')).toBeTruthy();
        expect(highlighted(10)).toBe(true);
        expect(highlighted(11)).toBe(false);
    });
});

describe('MessagesWithUnread in a Conversación', () => {
    const conversation = (messages: Message[], firstUnreadId: number | null) => (
        <ol>
            <MessagesWithUnread
                messages={messages}
                firstUnreadId={firstUnreadId}
                viewerId={viewerId}
                conversationId={2}
                itemProps={({ id }) => ({ onReply: () => {}, children: <a href="/hilo">Hilo de {id}</a> })}
            />
        </ol>
    );

    it('HU-04 (6): shows the line once the first Mensaje No leído is loaded from older history', () => {
        const { rerender } = render(conversation([reply(12), reply(13)], 11));
        expect(screen.queryByText('Nuevo')).toBeNull();
        expect([highlighted(12), highlighted(13)]).toEqual([true, true]);

        rerender(conversation([reply(10), reply(11), reply(12), reply(13)], 11));

        const line = screen.getByText('Nuevo');
        expect(follows(screen.getByText('Respuesta 10'), line)).toBe(true);
        expect(follows(line, screen.getByText('Respuesta 11'))).toBe(true);
        expect([highlighted(10), highlighted(11)]).toEqual([false, true]);
    });

    it('HU-04 (6): keeps what each Mensaje offers, read or No leído', () => {
        render(conversation([reply(10), reply(11)], 11));

        expect(screen.getAllByRole('button', { name: 'Responder en hilo' })).toHaveLength(2);
        expect(screen.getByText('Hilo de 10')).toBeTruthy();
        expect(screen.getByText('Hilo de 11')).toBeTruthy();
    });
});

describe('MessagesWithUnread once the Usuario leaves', () => {
    it('HU-04 (7): drops the mark from the page kept in history, so going back does not bring it back', () => {
        render(hilo([reply(10)], 10));

        expect(replaceProp).toHaveBeenCalledExactlyOnceWith('thread.first_unread_reply_id', null);
        expect(highlighted(10)).toBe(true);
    });

    it('HU-04 (7): drops it again when a later reload brings one back', () => {
        const { rerender } = render(hilo([reply(10)], null));

        rerender(hilo([reply(10), reply(11)], 11));

        expect(replaceProp).toHaveBeenCalledExactlyOnceWith('thread.first_unread_reply_id', null);
        expect(highlighted(11)).toBe(false);
    });

    it('HU-04 (7): leaves history alone when nothing was No leído', () => {
        render(hilo([reply(10)], null));

        expect(replaceProp).not.toHaveBeenCalled();
    });
});

describe('MessagesWithUnread when the browser goes back', () => {
    const conversation = (firstUnreadId: number | null) => (
        <ol>
            <MessagesWithUnread
                messages={[reply(10)]}
                firstUnreadId={firstUnreadId}
                viewerId={viewerId}
                conversationId={2}
            />
        </ol>
    );

    it('HU-04 (7): keeps the mark when going back stays in the Conversación', () => {
        render(conversation(10)).unmount();
        inertia.navigate('/conversations/2?thread=10');
        inertia.navigate('/conversations/2');

        render(conversation(null));

        expect(screen.getByText('Nuevo')).toBeTruthy();
        expect(highlighted(10)).toBe(true);
    });

    it('HU-04 (7): forgets the mark once the Usuario leaves the Conversación', () => {
        render(conversation(10)).unmount();
        inertia.navigate('/');
        inertia.navigate('/conversations/2');

        render(conversation(null));

        expect(screen.queryByText('Nuevo')).toBeNull();
        expect(highlighted(10)).toBe(false);
    });

    it('HU-04 (7, 9): forgets the mark once going back asks for another page', () => {
        render(conversation(10)).unmount();
        inertia.replaceVisit('/conversations/3');
        inertia.replaceVisit('/conversations/2');

        render(conversation(null));

        expect(screen.queryByText('Nuevo')).toBeNull();
        expect(highlighted(10)).toBe(false);
    });

    it('HU-04 (7, 9): forgets the mark once the Usuario comes back from another document', () => {
        const left = render(conversation(10));
        window.history.replaceState(null, '', '/conversations/2');

        reopenOnPageshow(new PageTransitionEvent('pageshow', { persisted: true }));
        left.unmount();
        render(conversation(null));

        expect(screen.queryByText('Nuevo')).toBeNull();
        expect(highlighted(10)).toBe(false);
    });
});

const arrival = (id: number, changes: object = {}) => ({
    conversation_id: 2,
    message_id: id,
    sender_id: otherId,
    thread: { parent_id: 9 },
    ...changes,
});

const arrive = (id: number, changes: object = {}) => act(() => inertia.arrive(arrival(id, changes)));

function arriveHidden(...ids: number[]) {
    showTab('hidden');
    ids.forEach((id) => arrive(id));
    showTab('visible');
}

describe('MessagesWithUnread when what arrived was out of sight', () => {
    it('HU-07 (9): marks what arrived with the tab hidden, with the line before it', () => {
        const { rerender } = render(hilo([reply(10)], null));

        arriveHidden(11);
        rerender(hilo([reply(10), reply(11)], 11));

        expect(follows(screen.getByText('Respuesta 10'), screen.getByText('Nuevo'))).toBe(true);
        expect(follows(screen.getByText('Nuevo'), screen.getByText('Respuesta 11'))).toBe(true);
        expect([highlighted(10), highlighted(11)]).toEqual([false, true]);
    });
});

describe('MessagesWithUnread after more than one absence or none', () => {
    it('HU-04 (8): keeps the line where it was and adds what arrived to what was marked', () => {
        const { rerender } = render(hilo([reply(10)], 10));
        arrive(11);
        rerender(hilo([reply(10), reply(11)], 11));

        arriveHidden(12);
        rerender(hilo([reply(10), reply(11), reply(12)], 12));

        expect(screen.getAllByText('Nuevo')).toHaveLength(1);
        expect(follows(screen.getByText('Nuevo'), screen.getByText('Respuesta 10'))).toBe(true);
        expect([highlighted(10), highlighted(11), highlighted(12)]).toEqual([true, false, true]);
    });

    it('HU-04 (8): marks nothing that arrived in view, even after the tab was hidden', () => {
        const { rerender } = render(hilo([reply(10)], null));
        showTab('hidden');
        showTab('visible');

        arrive(11);
        rerender(hilo([reply(10), reply(11)], 11));
        showTab('hidden');
        showTab('visible');

        expect(screen.queryByText('Nuevo')).toBeNull();
        expect(highlighted(11)).toBe(false);
    });

    it.each([
        ['another Conversación', { conversation_id: 3 }],
        ['another Hilo', { thread: { parent_id: 8 } }],
        ['the Conversación itself', { thread: undefined }],
        ["the Usuario's own", { sender_id: viewerId }],
    ])('HU-07 (9): ignores what arrives for %s', (_, changes) => {
        const { rerender } = render(hilo([reply(10)], null));

        showTab('hidden');
        arrive(11, changes);
        showTab('visible');
        rerender(hilo([reply(10), reply(11)], null));

        expect(screen.queryByText('Nuevo')).toBeNull();
        expect(highlighted(11)).toBe(false);
    });

    const conversation = (messages: Message[], covered: boolean) => (
        <ol>
            <MessagesWithUnread
                messages={messages}
                firstUnreadId={null}
                viewerId={viewerId}
                conversationId={2}
                isCovered={() => covered}
            />
        </ol>
    );

    it('HU-04 (8): marks what arrived while a Hilo covered the Conversación, once it shows again', () => {
        const { rerender } = render(conversation([reply(10)], true));

        arrive(11, { thread: undefined });
        rerender(conversation([reply(10), reply(11)], true));
        rerender(conversation([reply(10), reply(11)], false));

        expect(screen.getByText('Nuevo')).toBeTruthy();
        expect([highlighted(10), highlighted(11)]).toEqual([false, true]);
    });

    it('HU-04 (8): marks what a Hilo covered before it reached the Conversación', () => {
        const { rerender } = render(conversation([reply(10)], false));

        arrive(11, { thread: undefined });
        rerender(conversation([reply(10)], true));
        rerender(conversation([reply(10), reply(11)], true));
        rerender(conversation([reply(10), reply(11)], false));

        expect(highlighted(11)).toBe(true);
    });

    it('HU-04 (8): marks a covered Mensaje that the reload brought before its notice', () => {
        const { rerender } = render(conversation([reply(10)], true));

        arrive(11, { thread: undefined });
        rerender(conversation([reply(10), reply(11), reply(12)], true));
        arrive(12, { thread: undefined });
        rerender(conversation([reply(10), reply(11), reply(12)], false));

        expect([highlighted(11), highlighted(12)]).toEqual([true, true]);
    });

    it('HU-04 (7, 8): keeps what arrived out of sight when going back stays in the Conversación', () => {
        const { rerender, unmount } = render(conversation([reply(10)], true));
        arrive(11, { thread: undefined });
        rerender(conversation([reply(10), reply(11)], true));
        unmount();

        render(conversation([reply(10), reply(11)], false));

        expect(screen.getByText('Nuevo')).toBeTruthy();
        expect(highlighted(11)).toBe(true);
    });
});

describe('MessagesWithUnread matching what arrived to what shows', () => {
    it('HU-07 (9): marks each one even if they reach the list one at a time, and nothing after them', () => {
        const { rerender } = render(hilo([reply(10)], null));
        arriveHidden(11, 12);

        rerender(hilo([reply(10), reply(11)], null));
        rerender(hilo([reply(10), reply(11), reply(12)], null));
        arrive(13);
        rerender(hilo([reply(10), reply(11), reply(12), reply(13)], null));

        expect([highlighted(11), highlighted(12), highlighted(13)]).toEqual([true, true, false]);
        expect(screen.getAllByText('Nuevo')).toHaveLength(1);
    });

    it('HU-05 (11): marks what was still loading when the tab was hidden', () => {
        const { rerender } = render(hilo([reply(10)], null));

        arrive(11);
        showTab('hidden');
        showTab('visible');
        rerender(hilo([reply(10), reply(11)], null));

        expect(highlighted(11)).toBe(true);
    });

    it('HU-04 (8): marks nothing else when the same notice comes twice', () => {
        const { rerender } = render(hilo([reply(10)], null));
        arriveHidden(11, 11);
        rerender(hilo([reply(10), reply(11)], null));

        arrive(12);
        rerender(hilo([reply(10), reply(11), reply(12)], null));

        expect([highlighted(11), highlighted(12)]).toEqual([true, false]);
    });

    it('HU-04 (8): does not mark what was already seen when its notice comes again', () => {
        render(hilo([reply(10)], null));

        arriveHidden(10);

        expect(screen.queryByText('Nuevo')).toBeNull();
        expect(highlighted(10)).toBe(false);
    });

    it('HU-04 (8): puts the line before the first that arrived, whatever order the notices come in', () => {
        const { rerender } = render(hilo([reply(10)], null));
        arriveHidden(12, 11);

        rerender(hilo([reply(10), reply(11), reply(12)], null));

        expect(follows(screen.getByText('Respuesta 10'), screen.getByText('Nuevo'))).toBe(true);
        expect(follows(screen.getByText('Nuevo'), screen.getByText('Respuesta 11'))).toBe(true);
    });

    it('HU-04 (8): still shows the line when the reload does not bring the earliest that arrived', () => {
        const { rerender } = render(hilo([reply(10)], null));
        arriveHidden(11, 12);

        rerender(hilo([reply(10), reply(12)], null));

        expect(follows(screen.getByText('Respuesta 10'), screen.getByText('Nuevo'))).toBe(true);
        expect(follows(screen.getByText('Nuevo'), screen.getByText('Respuesta 12'))).toBe(true);
    });
});

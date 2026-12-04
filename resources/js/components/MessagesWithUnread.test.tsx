import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Message } from './MessageItem';
import { MessagesWithUnread } from './MessagesWithUnread';

const inertia = vi.hoisted(() => ({
    replaceProp: vi.fn(),
    url: '/conversations/2',
    navigate: (_url: string) => {},
}));
const { replaceProp } = inertia;

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ url: inertia.url }),
    router: {
        replaceProp: inertia.replaceProp,
        on: (_event: string, handler: (event: { detail: { page: { url: string } } }) => void) => {
            inertia.navigate = (url) => {
                inertia.url = url;
                handler({ detail: { page: { url } } });
            };
            return () => {};
        },
    },
}));

afterEach(() => {
    cleanup();
    inertia.navigate('/');
    inertia.url = '/conversations/2';
    replaceProp.mockClear();
});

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
                firstUnreadProp="thread.first_unread_reply_id"
                viewerId={viewerId}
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
                firstUnreadProp="first_unread_message_id"
                viewerId={viewerId}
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
                firstUnreadProp="first_unread_message_id"
                viewerId={viewerId}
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
});

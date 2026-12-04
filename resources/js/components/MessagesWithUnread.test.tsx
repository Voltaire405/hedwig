import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { Message } from './MessageItem';
import { MessagesWithUnread } from './MessagesWithUnread';

afterEach(cleanup);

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
            <MessagesWithUnread messages={replies} firstUnreadId={firstUnreadId} viewerId={viewerId} />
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

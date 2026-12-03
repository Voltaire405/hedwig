import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useOutbox } from './useOutbox';

type Visit = {
    onSuccess: () => void;
    onError: (errors: Record<string, string>) => void;
    onNetworkError: () => boolean;
};

const posts: Visit[] = [];

vi.mock('@inertiajs/react', () => ({
    router: { post: (_url: string, _data: unknown, visit: Visit) => posts.push(visit) },
}));

let keyCount = 0;

function freshKey(conversation: string) {
    keyCount += 1;

    return `user-${keyCount}:${conversation}`;
}

function openOutbox(key: string) {
    return renderHook(() => useOutbox(key, '/messages', { attachmentsUrl: '/attachments', onRejected: vi.fn() }));
}

beforeEach(() => {
    posts.length = 0;
});

describe('useOutbox', () => {
    it('HU-02 (6): keeps a No enviado Mensaje after leaving its Conversación and coming back', () => {
        const key = freshKey('conversation-1');
        const first = openOutbox(key);
        act(() => first.result.current.send('hola'));
        act(() => void posts[0].onNetworkError());
        first.unmount();

        const back = openOutbox(key);

        expect(back.result.current.outgoing).toMatchObject([{ body: 'hola', failed: true }]);
    });

    it('HU-02 (6): a send that fails after switching Conversación marks the Mensaje of its own Conversación', () => {
        const key = freshKey('conversation-1');
        const first = openOutbox(key);
        act(() => first.result.current.send('hola'));
        first.unmount();

        const other = openOutbox(key.replace('conversation-1', 'conversation-2'));
        act(() => void posts[0].onNetworkError());

        expect(other.result.current.outgoing).toEqual([]);
        expect(openOutbox(key).result.current.outgoing).toMatchObject([{ body: 'hola', failed: true }]);
    });

    it('HU-02 (6): a send that succeeds after switching Conversación leaves its Conversación', () => {
        const key = freshKey('conversation-1');
        const first = openOutbox(key);
        act(() => first.result.current.send('hola'));
        first.unmount();

        openOutbox(key.replace('conversation-1', 'conversation-2'));
        act(() => posts[0].onSuccess());

        expect(openOutbox(key).result.current.outgoing).toEqual([]);
    });

    it('HU-02 (6): another Usuario on the same tab does not see the pending Mensajes', () => {
        const key = freshKey('conversation-1');
        const ana = openOutbox(key);
        act(() => ana.result.current.send('hola'));
        ana.unmount();

        const luis = openOutbox(freshKey('conversation-1'));

        expect(luis.result.current.outgoing).toEqual([]);
    });

    it('HU-02 (7): retrying a No enviado Mensaje sends it again', () => {
        const outbox = openOutbox(freshKey('conversation-1'));
        act(() => outbox.result.current.send('hola'));
        act(() => void posts[0].onNetworkError());

        act(() => outbox.result.current.retry(outbox.result.current.outgoing[0]));
        act(() => posts[1].onSuccess());

        expect(posts).toHaveLength(2);
        expect(outbox.result.current.outgoing).toEqual([]);
    });
});

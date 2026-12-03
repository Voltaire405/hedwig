import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useOutbox } from './useOutbox';

type Visit = {
    data: { body: string; attachment_ids: number[]; client_id: string };
    onSuccess: () => void;
    onError: (errors: Record<string, string>) => void;
    onNetworkError: () => boolean;
};

const posts: Visit[] = [];
const signed: string[] = [];
const puts: FakeUpload[] = [];

vi.mock('@inertiajs/react', () => ({
    router: {
        post: (_url: string, data: Visit['data'], visit: Omit<Visit, 'data'>) => posts.push({ data, ...visit }),
    },
    http: {
        getClient: () => ({
            request: async ({ data }: { data: { name: string } }) => {
                signed.push(data.name);

                const id = signed.length;

                return { data: JSON.stringify({ id, url: `https://bucket/${id}`, method: 'PUT', headers: {} }) };
            },
        }),
    },
}));

class FakeUpload {
    upload: { onprogress: ((event: { loaded: number; total: number }) => void) | null } = { onprogress: null };
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onabort: (() => void) | null = null;
    status = 0;
    url = '';
    file: File | null = null;
    aborted = false;

    open(_method: string, url: string) {
        this.url = url;
    }

    setRequestHeader() {}

    send(file: File) {
        this.file = file;
        puts.push(this);
    }

    abort() {
        this.aborted = true;
        this.onabort?.();
    }

    progress(loaded: number) {
        this.upload.onprogress?.({ loaded, total: this.file!.size });
    }

    finish() {
        this.status = 200;
        this.onload?.();
    }

    fail() {
        this.onerror?.();
    }
}

vi.stubGlobal('XMLHttpRequest', FakeUpload);

function file(name: string, size = 100) {
    return new File(['x'.repeat(size)], name);
}

function uploadOf(name: string) {
    return puts.filter((put) => put.file?.name === name).at(-1)!;
}

// Signing a Archivo is a request; its answer arrives on a later turn of the event loop.
async function settle() {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

let keyCount = 0;

function freshKey(conversation: string) {
    keyCount += 1;

    return `user-${keyCount}:${conversation}`;
}

function openOutbox(key: string, onRejected = vi.fn()) {
    return renderHook(() => useOutbox(key, '/messages', { attachmentsUrl: '/attachments', onRejected }));
}

beforeEach(() => {
    posts.length = 0;
    signed.length = 0;
    puts.length = 0;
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

    it('HU-10 (3): shows how far each Archivo has gone up', async () => {
        const outbox = openOutbox(freshKey('conversation-1'));
        act(() => outbox.result.current.send('', [file('plano.pdf', 200), file('foto.png', 100)]));
        await settle();

        act(() => uploadOf('plano.pdf').progress(50));
        act(() => uploadOf('foto.png').progress(100));

        expect(outbox.result.current.outgoing[0].uploads.map((upload) => upload.progress)).toEqual([0.25, 1]);
    });

    it('HU-10 (4): cancelling while the Archivos go up stops them and the Mensaje is never sent', async () => {
        const outbox = openOutbox(freshKey('conversation-1'));
        act(() => outbox.result.current.send('mira', [file('plano.pdf'), file('foto.png')]));
        await settle();
        act(() => uploadOf('plano.pdf').finish());

        act(() => outbox.result.current.cancel(outbox.result.current.outgoing[0]));
        await settle();

        expect(uploadOf('foto.png').aborted).toBe(true);
        expect(outbox.result.current.outgoing).toEqual([]);
        expect(posts).toEqual([]);
    });

    it('HU-10 (4): cancelling before an Archivo is signed never uploads it', async () => {
        const outbox = openOutbox(freshKey('conversation-1'));
        act(() => outbox.result.current.send('', [file('plano.pdf')]));

        act(() => outbox.result.current.cancel(outbox.result.current.outgoing[0]));
        await settle();

        expect(puts).toEqual([]);
        expect(outbox.result.current.outgoing).toEqual([]);
        expect(posts).toEqual([]);
    });

    it('HU-10 (6): when an Archivo fails to go up, the Mensaje is No enviado with its text and Archivos', async () => {
        const outbox = openOutbox(freshKey('conversation-1'));
        act(() => outbox.result.current.send('mira', [file('plano.pdf'), file('foto.png')]));
        await settle();

        act(() => uploadOf('plano.pdf').fail());
        await settle();
        expect(outbox.result.current.outgoing[0].failed).toBe(false);

        act(() => uploadOf('foto.png').finish());
        await settle();

        expect(outbox.result.current.outgoing).toMatchObject([
            {
                body: 'mira',
                failed: true,
                uploads: [{ file: { name: 'plano.pdf' } }, { file: { name: 'foto.png' } }],
            },
        ]);
        expect(posts).toEqual([]);
    });

    it('HU-10 (6), HU-02 (7): the retry uploads only the Archivos that did not arrive and keeps the client_id', async () => {
        const outbox = openOutbox(freshKey('conversation-1'));
        act(() => outbox.result.current.send('mira', [file('plano.pdf'), file('foto.png')]));
        await settle();
        act(() => uploadOf('plano.pdf').fail());
        act(() => uploadOf('foto.png').finish());
        await settle();
        const clientId = outbox.result.current.outgoing[0].client_id;

        act(() => outbox.result.current.retry(outbox.result.current.outgoing[0]));
        await settle();
        act(() => uploadOf('plano.pdf').finish());
        await settle();

        expect(signed).toEqual(['plano.pdf', 'foto.png', 'plano.pdf']);
        expect(posts.map((post) => post.data)).toEqual([{ body: 'mira', attachment_ids: [3, 2], client_id: clientId }]);
    });

    it('HU-02 (7): retrying after the Mensaje itself failed sends the same Archivos without uploading them again', async () => {
        const outbox = openOutbox(freshKey('conversation-1'));
        act(() => outbox.result.current.send('', [file('plano.pdf')]));
        await settle();
        act(() => uploadOf('plano.pdf').finish());
        await settle();
        act(() => void posts[0].onNetworkError());

        act(() => outbox.result.current.retry(outbox.result.current.outgoing[0]));

        expect(signed).toEqual(['plano.pdf']);
        expect(posts.map((post) => post.data)).toEqual([posts[0].data, posts[0].data]);
    });

    it('HU-10 (6): a Mensaje with Archivos that Hedwig rejects stays No enviado with its text and Archivos', async () => {
        const onRejected = vi.fn();
        const outbox = openOutbox(freshKey('conversation-1'), onRejected);
        act(() => outbox.result.current.send('mira', [file('plano.pdf')]));
        await settle();
        act(() => uploadOf('plano.pdf').finish());
        await settle();

        act(() =>
            posts[0].onError({
                attachment_ids: '«plano.pdf» no terminó de subirse. Vuelve a intentarlo.',
            }),
        );

        expect(onRejected).not.toHaveBeenCalled();
        expect(outbox.result.current.outgoing).toMatchObject([
            {
                body: 'mira',
                failed: true,
                error: '«plano.pdf» no terminó de subirse. Vuelve a intentarlo.',
                uploads: [{ file: { name: 'plano.pdf' } }],
            },
        ]);
    });

    it('HU-10 (6): after Hedwig rejects the Archivos, the retry uploads them all again', async () => {
        const outbox = openOutbox(freshKey('conversation-1'));
        act(() => outbox.result.current.send('mira', [file('plano.pdf')]));
        await settle();
        act(() => uploadOf('plano.pdf').finish());
        await settle();
        act(() =>
            posts[0].onError({
                attachment_ids: 'Uno de los Archivos no se puede enviar.',
            }),
        );

        act(() => outbox.result.current.retry(outbox.result.current.outgoing[0]));
        await settle();
        act(() => uploadOf('plano.pdf').finish());
        await settle();

        expect(signed).toEqual(['plano.pdf', 'plano.pdf']);
        expect(posts[1].data).toMatchObject({
            attachment_ids: [2],
            client_id: posts[0].data.client_id,
        });
        expect(outbox.result.current.outgoing[0]).toMatchObject({
            failed: false,
            error: null,
        });
    });
});

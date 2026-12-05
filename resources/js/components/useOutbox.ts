import { http, router } from '@inertiajs/react';
import { useCallback, useSyncExternalStore } from 'react';

// `attachmentId` is set once the Archivo's bytes reached the bucket, so a retry skips it.
export type Upload = {
    file: File;
    kind: 'file' | 'voice_note';
    durationMs: number | null;
    progress: number;
    attachmentId: number | null;
};

export type VoiceNote = { blob: Blob; durationMs: number };

// `error` is why Hedwig rejected a Mensaje with Archivos, shown next to its retry.
export type Outgoing = { client_id: string; body: string; uploads: Upload[]; failed: boolean; error: string | null };

type Options = { attachmentsUrl: string; onRejected: (body: string, error: string) => void };

type Destination = Options & { key: string; url: string };

type SignedUpload = { id: number; url: string; method: string; headers: Record<string, string> };

// Kept outside the page so a Mensaje still pending or No enviado survives leaving its Conversación
// and coming back; it lives as long as the tab, which is what HU-02 (6) asks for. The key carries the
// Usuario so another one signing in on the same tab never sees it.
const outboxes = new Map<string, Outgoing[]>();
const listeners = new Set<() => void>();
const empty: Outgoing[] = [];

function subscribe(listener: () => void) {
    listeners.add(listener);

    return () => listeners.delete(listener);
}

function change(key: string, update: (current: Outgoing[]) => Outgoing[]) {
    const next = update(outboxes.get(key) ?? empty);
    if (next.length === 0) {
        outboxes.delete(key);
    } else {
        outboxes.set(key, next);
    }
    listeners.forEach((listener) => listener());
}

function changeMessage(key: string, clientId: string, update: (message: Outgoing) => Outgoing | null) {
    change(key, (current) =>
        current.flatMap((message) => {
            if (message.client_id !== clientId) {
                return [message];
            }
            const changed = update(message);

            return changed ? [changed] : [];
        }),
    );
}

function changeUpload(key: string, clientId: string, index: number, update: Partial<Upload>) {
    changeMessage(key, clientId, (message) => ({
        ...message,
        uploads: message.uploads.map((upload, position) => (position === index ? { ...upload, ...update } : upload)),
    }));
}

// Only a change of a whole percent reaches the store, so the history doesn't repaint on every event.
function reportProgress(key: string, clientId: string, index: number, progress: number) {
    const current = find(key, clientId)?.uploads[index];
    if (current && Math.floor(current.progress * 100) === Math.floor(progress * 100)) {
        return;
    }
    changeUpload(key, clientId, index, { progress });
}

function pendingUpload(file: File, kind: Upload['kind'] = 'file', durationMs: number | null = null): Upload {
    return { file, kind, durationMs, progress: 0, attachmentId: null };
}

function find(key: string, clientId: string) {
    return outboxes.get(key)?.find((message) => message.client_id === clientId);
}

// Kept outside the page for the same reason as the outbox: the Archivos keep going up after leaving
// the Conversación, and cancelling has to reach them. Present only while a Mensaje's Archivos go up.
const uploading = new Map<string, AbortController>();

async function upload(
    attachmentsUrl: string,
    { file, kind, durationMs }: Upload,
    signal: AbortSignal,
    onProgress: (progress: number) => void,
) {
    const response = await http.getClient().request({
        method: 'post',
        url: attachmentsUrl,
        data: {
            kind,
            name: file.name,
            content_type: file.type || 'application/octet-stream',
            size: file.size,
            ...(kind === 'voice_note' && { duration_ms: durationMs }),
        },
        headers: { Accept: 'application/json' },
        signal,
    });
    signal.throwIfAborted();
    const signed = JSON.parse(response.data) as SignedUpload;
    await put(signed, file, signal, onProgress);

    return signed.id;
}

// A bare XMLHttpRequest: Inertia's client adds headers that the bucket's CORS would have to allow.
function put(signed: SignedUpload, file: File, signal: AbortSignal, onProgress: (progress: number) => void) {
    return new Promise<void>((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open(signed.method, signed.url);
        Object.entries(signed.headers).forEach(([name, value]) => request.setRequestHeader(name, value));
        request.upload.onprogress = (event) => onProgress(event.loaded / event.total);
        request.onload = () => (request.status < 300 ? resolve() : reject(new Error(`PUT ${request.status}`)));
        request.onerror = () => reject(new Error('PUT failed'));
        request.onabort = () => reject(new Error('PUT aborted'));
        signal.addEventListener('abort', () => request.abort());
        request.send(file);
    });
}

// Waits for every upload, so a retry never starts while one is still going up.
async function uploadMissing(key: string, clientId: string, attachmentsUrl: string) {
    const controller = new AbortController();
    uploading.set(clientId, controller);
    const missing = (find(key, clientId)?.uploads ?? [])
        .map((pending, index) => ({ pending, index }))
        .filter(({ pending }) => pending.attachmentId === null);
    const results = await Promise.allSettled(
        missing.map(async ({ pending, index }) => {
            changeUpload(key, clientId, index, { progress: 0 });
            const attachmentId = await upload(attachmentsUrl, pending, controller.signal, (progress) =>
                reportProgress(key, clientId, index, progress),
            );
            changeUpload(key, clientId, index, { progress: 1, attachmentId });
        }),
    );
    uploading.delete(clientId);

    return !controller.signal.aborted && results.every((result) => result.status === 'fulfilled');
}

function markFailed(key: string, clientId: string) {
    changeMessage(key, clientId, (pending) => ({ ...pending, failed: true }));
}

const refusedIndex = /^attachment_ids\.(\d+)$/;

// Hedwig names each Archivo it refused by its index, so the retry uploads only those; when it names
// none, the retry uploads them all.
function resetRefused(message: Outgoing, errors: Record<string, string>): Upload[] {
    const refused = new Set(
        Object.keys(errors).flatMap((field) => {
            const index = refusedIndex.exec(field)?.[1];

            return index === undefined ? [] : [Number(index)];
        }),
    );

    return message.uploads.map((upload, index) =>
        refused.size === 0 || refused.has(index) ? { ...upload, progress: 0, attachmentId: null } : upload,
    );
}

function firstRefusal(errors: Record<string, string>) {
    return Object.entries(errors).find(([field]) => refusedIndex.test(field))?.[1];
}

function post({ key, url, onRejected }: Destination, clientId: string) {
    const message = find(key, clientId);
    if (!message) {
        return;
    }
    const failed = () => {
        markFailed(key, clientId);

        return false;
    };
    router.post(
        url,
        {
            body: message.body,
            attachment_ids: message.uploads.map((upload) => upload.attachmentId),
            client_id: clientId,
        },
        {
            preserveScroll: true,
            preserveState: true,
            // A second Mensaje sent before the first one returns must not cancel it.
            async: true,
            onSuccess: () => changeMessage(key, clientId, () => null),
            onError: (errors) => {
                const error =
                    errors.body ?? errors.attachment_ids ?? firstRefusal(errors) ?? 'No se pudo enviar el Mensaje.';
                if (message.uploads.length === 0) {
                    changeMessage(key, clientId, () => null);
                    onRejected(message.body, error);
                    return;
                }
                // Unlike a text alone, the Archivos stay with the No enviado Mensaje (HU-10 (6)).
                changeMessage(key, clientId, (pending) => ({
                    ...pending,
                    failed: true,
                    error,
                    uploads: resetRefused(pending, errors),
                }));
            },
            onHttpException: failed,
            onNetworkError: failed,
            // Going back to a Conversación cancels what is in flight. Retrying one that did arrive
            // does not duplicate it.
            onCancel: failed,
        },
    );
}

function deliver(destination: Destination, clientId: string) {
    const { key, attachmentsUrl } = destination;
    if (find(key, clientId)?.uploads.every((upload) => upload.attachmentId !== null)) {
        post(destination, clientId);
        return;
    }
    void uploadMissing(key, clientId, attachmentsUrl).then((uploaded) =>
        uploaded ? post(destination, clientId) : markFailed(key, clientId),
    );
}

// `key` must name the Usuario as well as the place the Mensaje goes to.
export function useOutbox(key: string, url: string, { attachmentsUrl, onRejected }: Options) {
    const outgoing = useSyncExternalStore(subscribe, () => outboxes.get(key) ?? empty);

    const deliverHere = useCallback(
        (clientId: string) => deliver({ key, url, attachmentsUrl, onRejected }, clientId),
        [attachmentsUrl, key, onRejected, url],
    );

    const enqueue = useCallback(
        (body: string, uploads: Upload[]) => {
            const message = { client_id: crypto.randomUUID(), body, uploads, failed: false, error: null };
            change(key, (current) => [...current, message]);
            deliverHere(message.client_id);
        },
        [deliverHere, key],
    );

    const send = useCallback(
        (body: string, files: File[] = []) =>
            enqueue(
                body,
                files.map((file) => pendingUpload(file)),
            ),
        [enqueue],
    );

    // A Nota de audio goes alone, without text or Archivos (HU-11 (5)).
    const sendVoiceNote = useCallback(
        ({ blob, durationMs }: VoiceNote) =>
            enqueue('', [
                pendingUpload(new File([blob], 'Nota de audio', { type: blob.type }), 'voice_note', durationMs),
            ]),
        [enqueue],
    );

    const retry = useCallback(
        (message: Outgoing) => {
            changeMessage(key, message.client_id, (pending) => ({ ...pending, failed: false, error: null }));
            deliverHere(message.client_id);
        },
        [deliverHere, key],
    );

    // Only while the Archivos go up: once the Mensaje is posted it may already have reached Hedwig.
    const cancel = useCallback(
        (message: Outgoing) => {
            const controller = uploading.get(message.client_id);
            if (!controller) {
                return;
            }
            changeMessage(key, message.client_id, () => null);
            controller.abort();
        },
        [key],
    );

    // Only a No enviado Mensaje: while one goes out, cancelling is the way out.
    const discard = useCallback(
        (message: Outgoing) => changeMessage(key, message.client_id, (pending) => (pending.failed ? null : pending)),
        [key],
    );

    return { outgoing, send, sendVoiceNote, retry, cancel, discard };
}

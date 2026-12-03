import { http, router } from '@inertiajs/react';
import { useCallback, useSyncExternalStore } from 'react';

export type Outgoing = { client_id: string; body: string; files: File[]; failed: boolean };

type Options = { attachmentsUrl: string; onRejected: (body: string, error: string) => void };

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

// The bytes go straight to the bucket, so Hedwig only signs each Archivo and then refers to it.
async function upload(attachmentsUrl: string, file: File) {
    const response = await http.getClient().request({
        method: 'post',
        url: attachmentsUrl,
        data: { name: file.name, content_type: file.type || 'application/octet-stream', size: file.size },
        headers: { Accept: 'application/json' },
    });
    const signed = JSON.parse(response.data) as SignedUpload;
    await put(signed, file);

    return signed.id;
}

// A bare XMLHttpRequest: Inertia's client adds headers that the bucket's CORS would have to allow.
function put(signed: SignedUpload, file: File) {
    return new Promise<void>((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open(signed.method, signed.url);
        Object.entries(signed.headers).forEach(([name, value]) => request.setRequestHeader(name, value));
        request.onload = () => (request.status < 300 ? resolve() : reject(new Error(`PUT ${request.status}`)));
        request.onerror = () => reject(new Error('PUT failed'));
        request.send(file);
    });
}

// `key` must name the Usuario as well as the place the Mensaje goes to.
export function useOutbox(key: string, url: string, { attachmentsUrl, onRejected }: Options) {
    const outgoing = useSyncExternalStore(subscribe, () => outboxes.get(key) ?? empty);

    const deliver = useCallback(
        (message: Outgoing) => {
            const failed = () => {
                changeMessage(key, message.client_id, (pending) => ({ ...pending, failed: true }));

                return false;
            };

            const post = (attachmentIds: number[]) =>
                router.post(
                    url,
                    { body: message.body, attachment_ids: attachmentIds, client_id: message.client_id },
                    {
                        preserveScroll: true,
                        preserveState: true,
                        // A second Mensaje sent before the first one returns must not cancel it.
                        async: true,
                        onSuccess: () => changeMessage(key, message.client_id, () => null),
                        onError: (errors) => {
                            changeMessage(key, message.client_id, () => null);
                            onRejected(
                                message.body,
                                errors.body ?? errors.attachment_ids ?? 'No se pudo enviar el Mensaje.',
                            );
                        },
                        onHttpException: failed,
                        onNetworkError: failed,
                    },
                );

            if (message.files.length === 0) {
                post([]);
                return;
            }
            Promise.all(message.files.map((file) => upload(attachmentsUrl, file))).then(post, failed);
        },
        [attachmentsUrl, key, onRejected, url],
    );

    const send = useCallback(
        (body: string, files: File[] = []) => {
            const message = { client_id: crypto.randomUUID(), body, files, failed: false };
            change(key, (current) => [...current, message]);
            deliver(message);
        },
        [deliver, key],
    );

    const retry = useCallback(
        (message: Outgoing) => {
            changeMessage(key, message.client_id, (pending) => ({ ...pending, failed: false }));
            deliver({ ...message, failed: false });
        },
        [deliver, key],
    );

    return { outgoing, send, retry };
}

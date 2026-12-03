import { router } from '@inertiajs/react';
import { useCallback, useSyncExternalStore } from 'react';

export type Outgoing = { client_id: string; body: string; failed: boolean };

type Callbacks = { onRejected: (body: string, error: string) => void };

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

export function useOutbox(userId: number, conversationId: number, { onRejected }: Callbacks) {
    const key = `${userId}:${conversationId}`;
    const outgoing = useSyncExternalStore(subscribe, () => outboxes.get(key) ?? empty);

    const deliver = useCallback(
        (message: Outgoing) => {
            const failed = () => {
                changeMessage(key, message.client_id, (pending) => ({ ...pending, failed: true }));

                return false;
            };

            router.post(
                `/conversations/${conversationId}/messages`,
                { body: message.body, client_id: message.client_id },
                {
                    preserveScroll: true,
                    preserveState: true,
                    // A second Mensaje sent before the first one returns must not cancel it.
                    async: true,
                    onSuccess: () => changeMessage(key, message.client_id, () => null),
                    onError: (errors) => {
                        changeMessage(key, message.client_id, () => null);
                        onRejected(message.body, errors.body ?? 'No se pudo enviar el Mensaje.');
                    },
                    onHttpException: failed,
                    onNetworkError: failed,
                },
            );
        },
        [conversationId, key, onRejected],
    );

    const send = useCallback(
        (body: string) => {
            const message = { client_id: crypto.randomUUID(), body, failed: false };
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

import { router } from '@inertiajs/react';
import { useCallback, useState } from 'react';

export type Outgoing = { client_id: string; body: string; failed: boolean };

type Callbacks = { onRejected: (body: string, error: string) => void };

export function useOutbox(conversationId: number, { onRejected }: Callbacks) {
    const [outgoing, setOutgoing] = useState<Outgoing[]>([]);

    const update = useCallback(
        (clientId: string, change: (message: Outgoing) => Outgoing | null) =>
            setOutgoing((current) =>
                current.flatMap((message) => {
                    if (message.client_id !== clientId) {
                        return [message];
                    }
                    const changed = change(message);

                    return changed ? [changed] : [];
                }),
            ),
        [],
    );

    const deliver = useCallback(
        (message: Outgoing) => {
            const failed = () => {
                update(message.client_id, (pending) => ({ ...pending, failed: true }));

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
                    onSuccess: () => update(message.client_id, () => null),
                    onError: (errors) => {
                        update(message.client_id, () => null);
                        onRejected(message.body, errors.body ?? 'No se pudo enviar el Mensaje.');
                    },
                    onHttpException: failed,
                    onNetworkError: failed,
                },
            );
        },
        [conversationId, onRejected, update],
    );

    const send = useCallback(
        (body: string) => {
            const message = { client_id: crypto.randomUUID(), body, failed: false };
            setOutgoing((current) => [...current, message]);
            deliver(message);
        },
        [deliver],
    );

    const retry = useCallback(
        (message: Outgoing) => {
            update(message.client_id, (pending) => ({ ...pending, failed: false }));
            deliver({ ...message, failed: false });
        },
        [deliver, update],
    );

    return { outgoing, send, retry };
}

import type { ReactNode } from 'react';

import type { Outgoing } from '@/components/useOutbox';

export type Participant = { id: number; name: string; email: string };
export type ThreadSummary = { replies: number; last_reply_at: string };
export type Message = {
    id: number;
    body: string;
    sender: Participant;
    sent_at: string;
    thread: ThreadSummary | null;
};

export const sentAt = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

export function MessageItem({ message, children }: { message: Message; children?: ReactNode }) {
    return (
        <li className="flex flex-col">
            <p className="text-sm">
                <span className="font-semibold">{message.sender.name}</span>{' '}
                <time dateTime={message.sent_at} className="text-xs text-zinc-500">
                    {sentAt.format(new Date(message.sent_at))}
                </time>
            </p>
            <p className="text-sm break-words whitespace-pre-wrap">{message.body}</p>
            {children}
        </li>
    );
}

export function OutgoingItem({
    message,
    sender,
    onRetry,
}: {
    message: Outgoing;
    sender?: string;
    onRetry: () => void;
}) {
    return (
        <li className="flex flex-col">
            <p className="text-sm">
                <span className="font-semibold">{sender}</span>{' '}
                {message.failed ? (
                    <span className="text-xs text-red-600">
                        No enviado.{' '}
                        <button type="button" onClick={onRetry} className="font-medium underline">
                            Reintentar
                        </button>
                    </span>
                ) : (
                    <span className="text-xs text-zinc-500">Enviando…</span>
                )}
            </p>
            <p className={`text-sm break-words whitespace-pre-wrap ${message.failed ? 'text-zinc-500' : ''}`}>
                {message.body}
            </p>
        </li>
    );
}

import type { KeyboardEvent, ReactNode } from 'react';

import { AttachmentView } from '@/components/AttachmentView';
import Avatar from '@/components/Avatar';
import { minutesAndSeconds } from '@/components/duration';
import { fileSize } from '@/components/fileSize';
import type { Outgoing, useOutbox } from '@/components/useOutbox';

export type Participant = { id: number; name: string; email: string };
export type ThreadActivity = { parent_id: number; replies: number; last_reply_at: string };
export type ThreadSummary = ThreadActivity & { unread: boolean };
export type Attachment = {
    id: number;
    kind: 'file' | 'voice_note';
    name: string;
    content_type: string;
    size: number;
    duration_ms: number | null;
    url: string;
    download_url: string;
};
export type Message = {
    id: number;
    body: string | null;
    attachments: Attachment[];
    sender: Participant;
    sent_at: string;
    thread: ThreadSummary | null;
};

export const sentAt = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

type Props = { message: Message; unread?: boolean; onReply?: () => void; children?: ReactNode };

function replyOnT(event: KeyboardEvent<HTMLLIElement>, onReply?: () => void) {
    if (onReply && event.target === event.currentTarget && event.key.toLowerCase() === 't') {
        event.preventDefault();
        onReply();
    }
}

export function MessageItem({ message, unread, onReply, children }: Props) {
    return (
        <li
            data-message
            data-unread={unread || undefined}
            tabIndex={onReply ? -1 : undefined}
            onKeyDown={(event) => replyOnT(event, onReply)}
            className={`group relative flex min-w-0 gap-3 rounded-md px-2 py-1 focus:outline-none ${
                unread ? 'bg-brand-50 focus-within:bg-brand-100' : 'hover:bg-zinc-50 focus-within:bg-zinc-100'
            }`}
        >
            {onReply && (
                <div className="absolute -top-4 right-2 z-10 hidden rounded-lg border border-zinc-200 bg-white p-0.5 shadow-sm group-focus-within:flex group-hover:flex">
                    <button
                        type="button"
                        onClick={onReply}
                        aria-label="Responder en hilo"
                        aria-keyshortcuts="T"
                        className="peer rounded-md p-1.5 text-zinc-700 hover:bg-zinc-100"
                    >
                        <ReplyIcon />
                    </button>
                    <span
                        role="tooltip"
                        className="pointer-events-none absolute right-0 bottom-full mb-2 hidden flex-col items-center gap-1 rounded-lg bg-zinc-900 px-3 py-2 text-sm font-semibold whitespace-nowrap text-white peer-hover:flex peer-focus-visible:flex"
                    >
                        Responder en hilo
                        <kbd className="rounded bg-white/15 px-1.5 font-sans text-xs">T</kbd>
                    </span>
                </div>
            )}
            <Avatar name={message.sender.name} className="mt-0.5 size-9" />
            <div className="flex min-w-0 flex-1 flex-col">
                <p>
                    <span className="text-base font-bold">{message.sender.name}</span>{' '}
                    <time dateTime={message.sent_at} className="text-xs text-zinc-500">
                        {sentAt.format(new Date(message.sent_at))}
                    </time>
                </p>
                {message.body !== null && <p className="text-sm break-words whitespace-pre-wrap">{message.body}</p>}
                {message.attachments.length > 0 && (
                    <ul className="mt-1 flex flex-col gap-1">
                        {message.attachments.map((attachment) => (
                            <AttachmentView key={attachment.id} attachment={attachment} />
                        ))}
                    </ul>
                )}
                {children}
            </div>
        </li>
    );
}

type OutgoingActions = Pick<ReturnType<typeof useOutbox>, 'retry' | 'cancel' | 'discard'>;

export function OutgoingItem({
    message,
    sender,
    outbox,
}: {
    message: Outgoing;
    sender?: string;
    outbox: OutgoingActions;
}) {
    const uploading = message.uploads.some((upload) => upload.attachmentId === null);

    return (
        <li className="flex min-w-0 gap-3 px-2 py-1">
            <Avatar name={sender} className="mt-0.5 size-9" />
            <div className="flex min-w-0 flex-1 flex-col">
                <p>
                    <span className="text-base font-bold">{sender}</span>{' '}
                    {message.failed ? (
                        <span className="text-xs text-red-600">
                            No enviado.{message.error && ` ${message.error}`}{' '}
                            <button
                                type="button"
                                onClick={() => outbox.retry(message)}
                                className="font-medium underline"
                            >
                                Reintentar
                            </button>{' '}
                            <button
                                type="button"
                                onClick={() => outbox.discard(message)}
                                className="font-medium underline"
                            >
                                Descartar
                            </button>
                        </span>
                    ) : (
                        <span className="text-xs text-zinc-500">
                            Enviando…{' '}
                            {uploading && (
                                <button
                                    type="button"
                                    onClick={() => outbox.cancel(message)}
                                    className="font-medium underline"
                                >
                                    Cancelar
                                </button>
                            )}
                        </span>
                    )}
                </p>
                {message.body.trim() !== '' && (
                    <p className={`text-sm break-words whitespace-pre-wrap ${message.failed ? 'text-zinc-500' : ''}`}>
                        {message.body}
                    </p>
                )}
                {message.uploads.length > 0 && (
                    <ul className="mt-1 flex max-w-sm flex-col gap-1 text-xs text-zinc-500">
                        {message.uploads.map(({ file, kind, durationMs, progress }, index) => (
                            <li key={`${index}-${file.name}`} className="flex flex-col gap-0.5">
                                <span className="truncate" title={file.name}>
                                    {kind === 'voice_note'
                                        ? `Nota de audio (${minutesAndSeconds(durationMs ?? 0)})`
                                        : `${file.name} · ${fileSize(file.size)}`}
                                </span>
                                {!message.failed && (
                                    <progress
                                        aria-label={`Envío de ${file.name}`}
                                        value={progress}
                                        className="h-1 w-full accent-brand-700"
                                    />
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </li>
    );
}

function ReplyIcon() {
    return (
        <svg aria-hidden viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-5">
            <path d="M10 3.5c-3.9 0-7 2.6-7 5.9 0 1.6.8 3.1 2 4.1l-.6 2.9 3.1-1.5c.8.3 1.6.4 2.5.4 3.9 0 7-2.6 7-5.9s-3.1-5.9-7-5.9Z" />
            <path d="M7 8.5h6M7 11h4" strokeLinecap="round" />
        </svg>
    );
}

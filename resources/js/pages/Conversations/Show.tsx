import { usePage } from '@inertiajs/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';

import { useOutbox } from '@/components/useOutbox';
import { useTypingIndicator } from '@/components/useTypingIndicator';
import AppLayout from '@/layouts/AppLayout';

type Participant = { id: number; name: string; email: string };
type Message = { id: number; body: string; sender: Participant; sent_at: string };

type Props = {
    conversation: { id: number; viewer_id: number };
    participant: Participant;
    messages: Message[];
    has_older: boolean;
};

type History = { messages: Message[]; has_older: boolean };

const LOAD_OLDER_THRESHOLD = 100;

const sentAt = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

function mergeById(current: Message[], incoming: Message[]) {
    const byId = new Map(current.map((message) => [message.id, message]));
    for (const message of incoming) {
        byId.set(message.id, message);
    }

    return [...byId.values()].sort((a, b) => a.id - b.id);
}

function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
    }
}

export default function Show(props: Props) {
    return <ConversationView key={props.conversation.id} {...props} />;
}

function ConversationView({ conversation, participant, messages: recent, has_older }: Props) {
    const list = useRef<HTMLOListElement>(null);
    // Each visit only brings the latest batch, so once a Mensaje is sent the oldest one in it falls
    // out; keeping every batch received avoids a gap between the loaded history and the latest batch.
    const [messages, setMessages] = useState(recent);
    const [hasOlder, setHasOlder] = useState(has_older);
    const [loadingOlder, setLoadingOlder] = useState(false);
    const heightBeforeOlder = useRef<number | null>(null);
    // Scroll events outrun re-renders, so the state alone would let the same batch be requested twice.
    const requestingOlder = useRef(false);
    const lastMessageId = messages.at(-1)?.id;
    const firstMessageId = messages.at(0)?.id;
    const lastIncomingMessageId = messages.findLast((message) => message.sender.id === participant.id)?.id;
    const typing = useTypingIndicator(conversation.id, conversation.viewer_id, participant.id, lastIncomingMessageId);
    const myName = usePage().props.auth.user?.name;
    const bodyField = useRef<HTMLTextAreaElement>(null);
    const [rejection, setRejection] = useState<string>();
    const outbox = useOutbox(conversation.id, {
        // A rejected Mensaje would fail again unchanged, so its text goes back to be corrected.
        onRejected: useCallback((body: string, error: string) => {
            if (bodyField.current) {
                const draft = bodyField.current.value;
                bodyField.current.value = draft.trim() === '' ? body : `${body}\n${draft}`;
            }
            setRejection(error);
        }, []),
    });

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const body = bodyField.current?.value ?? '';
        if (body.trim() === '') {
            return;
        }
        setRejection(undefined);
        typing.onSend();
        outbox.send(body);
        if (bodyField.current) {
            bodyField.current.value = '';
        }
    };

    useEffect(() => setMessages((current) => mergeById(current, recent)), [recent]);

    useEffect(() => {
        list.current?.scrollTo({ top: list.current.scrollHeight });
    }, [lastMessageId, outbox.outgoing.length]);

    useLayoutEffect(() => {
        if (list.current && heightBeforeOlder.current !== null) {
            list.current.scrollTop += list.current.scrollHeight - heightBeforeOlder.current;
            heightBeforeOlder.current = null;
        }
    }, [firstMessageId]);

    const loadOlder = useCallback(async () => {
        if (!hasOlder || requestingOlder.current || firstMessageId === undefined || !list.current) {
            return;
        }
        requestingOlder.current = true;
        setLoadingOlder(true);
        try {
            const response = await fetch(`/conversations/${conversation.id}/messages?before=${firstMessageId}`, {
                headers: { Accept: 'application/json' },
            });
            if (!response.ok) {
                return;
            }
            const history: History = await response.json();
            heightBeforeOlder.current = list.current.scrollHeight;
            setMessages((current) => mergeById(current, history.messages));
            setHasOlder(history.has_older);
        } finally {
            requestingOlder.current = false;
            setLoadingOlder(false);
        }
    }, [conversation.id, firstMessageId, hasOlder]);

    useEffect(() => {
        const element = list.current;
        if (element && element.scrollHeight <= element.clientHeight) {
            void loadOlder();
        }
    }, [loadOlder]);

    return (
        <AppLayout title={participant.name}>
            <div className="flex h-full flex-col gap-4">
                {loadingOlder && <p className="text-center text-xs text-zinc-500">Cargando Mensajes anteriores…</p>}
                <ol
                    ref={list}
                    onScroll={(event) => {
                        if (event.currentTarget.scrollTop < LOAD_OLDER_THRESHOLD) {
                            void loadOlder();
                        }
                    }}
                    className="flex flex-1 flex-col gap-3 overflow-y-auto"
                >
                    {messages.length === 0 && outbox.outgoing.length === 0 && (
                        <li className="text-sm text-zinc-600">Aún no hay Mensajes. Escribe el primero.</li>
                    )}
                    {messages.map((message) => (
                        <li key={message.id} className="flex flex-col">
                            <p className="text-sm">
                                <span className="font-semibold">{message.sender.name}</span>{' '}
                                <time dateTime={message.sent_at} className="text-xs text-zinc-500">
                                    {sentAt.format(new Date(message.sent_at))}
                                </time>
                            </p>
                            <p className="text-sm break-words whitespace-pre-wrap">{message.body}</p>
                        </li>
                    ))}
                    {outbox.outgoing.map((message) => (
                        <li key={message.client_id} className="flex flex-col">
                            <p className="text-sm">
                                <span className="font-semibold">{myName}</span>{' '}
                                {message.failed ? (
                                    <span className="text-xs text-red-600">
                                        No enviado.{' '}
                                        <button
                                            type="button"
                                            onClick={() => outbox.retry(message)}
                                            className="font-medium underline"
                                        >
                                            Reintentar
                                        </button>
                                    </span>
                                ) : (
                                    <span className="text-xs text-zinc-500">Enviando…</span>
                                )}
                            </p>
                            <p
                                className={`text-sm break-words whitespace-pre-wrap ${message.failed ? 'text-zinc-500' : ''}`}
                            >
                                {message.body}
                            </p>
                        </li>
                    ))}
                </ol>

                <form onSubmit={submit} className="flex flex-col gap-1">
                    <p aria-live="polite" className="h-4 text-xs text-zinc-500">
                        {typing.otherIsTyping && `${participant.name} está escribiendo…`}
                    </p>
                    <label htmlFor="body" className="sr-only">
                        Mensaje para {participant.name}
                    </label>
                    <textarea
                        ref={bodyField}
                        id="body"
                        name="body"
                        rows={2}
                        required
                        autoFocus
                        onKeyDown={sendOnEnter}
                        onChange={(event) => typing.onDraftChange(event.currentTarget.value)}
                        placeholder={`Enviar un mensaje a ${participant.name}`}
                        className="w-full resize-none rounded-md border border-zinc-300 px-3 py-2 text-sm"
                    />
                    {rejection && <p className="text-sm text-red-600">{rejection}</p>}
                </form>
            </div>
        </AppLayout>
    );
}

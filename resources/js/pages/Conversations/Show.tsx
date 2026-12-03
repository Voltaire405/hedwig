import { Link, router, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';

import { CloseIcon } from '@/components/icons';
import Composer, { type ComposerHandle } from '@/components/Composer';
import {
    MessageItem,
    OutgoingItem,
    type Message,
    type Participant,
    type ThreadSummary,
} from '@/components/MessageItem';
import { useOutbox } from '@/components/useOutbox';
import { useTypingIndicator } from '@/components/useTypingIndicator';
import AppLayout from '@/layouts/AppLayout';

type Thread = { parent: Message; replies: Message[] };

type Props = {
    conversation: { id: number; viewer_id: number };
    participant: Participant;
    messages: Message[];
    has_older: boolean;
    thread: Thread | null;
};

type History = { messages: Message[]; has_older: boolean };

type MessageSent = { conversation_id: number; thread?: ThreadSummary };

const LOAD_OLDER_THRESHOLD = 100;

const replyTime = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

function mergeById(current: Message[], incoming: Message[]) {
    const byId = new Map(current.map((message) => [message.id, message]));
    for (const message of incoming) {
        byId.set(message.id, message);
    }

    return [...byId.values()].sort((a, b) => a.id - b.id);
}

function threadHref(conversationId: number, messageId?: number) {
    return messageId === undefined
        ? `/conversations/${conversationId}`
        : `/conversations/${conversationId}?thread=${messageId}`;
}

// Arrow keys move between Mensajes, as in Slack, so the reply shortcut works without a mouse.
function moveBetweenMessages(event: KeyboardEvent<HTMLOListElement>) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
        return;
    }
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-message]')];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = items[index + (event.key === 'ArrowUp' ? -1 : 1)];
    if (index !== -1 && next) {
        event.preventDefault();
        next.focus();
    }
}

// Opening or closing a Hilo only swaps the panel; the Conversación and its loaded history stay put.
const threadVisit = { preserveState: true, preserveScroll: true, only: ['thread'] };

export default function Show(props: Props) {
    return <ConversationView key={props.conversation.id} {...props} />;
}

function ConversationView({ conversation, participant, messages: recent, has_older, thread }: Props) {
    const list = useRef<HTMLOListElement>(null);
    // Each visit only brings the latest batch, so once a Mensaje is sent the oldest one in it falls
    // out; keeping every batch received avoids a gap between the loaded history and the latest batch.
    const [messages, setMessages] = useState(recent);
    const [hasOlder, setHasOlder] = useState(has_older);
    const [loadingOlder, setLoadingOlder] = useState(false);
    const heightBeforeOlder = useRef<number | null>(null);
    // Hiding the list behind the Hilo on a narrow screen resets its scroll, so closing the Hilo puts
    // the reader back where they were, or at the latest Mensaje when the page opened on the Hilo.
    const lastScrollTop = useRef<number | null>(null);
    const threadOpen = thread !== null;
    // Scroll events outrun re-renders, so the state alone would let the same batch be requested twice.
    const requestingOlder = useRef(false);
    const lastMessageId = messages.at(-1)?.id;
    const firstMessageId = messages.at(0)?.id;
    const lastIncomingMessageId = messages.findLast((message) => message.sender.id === participant.id)?.id;
    const typing = useTypingIndicator(conversation.id, conversation.viewer_id, participant.id, lastIncomingMessageId);
    const myName = usePage().props.auth.user?.name;
    const composer = useRef<ComposerHandle>(null);
    const outbox = useOutbox(
        `${conversation.viewer_id}:${conversation.id}`,
        `/conversations/${conversation.id}/messages`,
        {
            onRejected: useCallback((body: string, error: string) => composer.current?.restore(body, error), []),
        },
    );

    useEffect(() => setMessages((current) => mergeById(current, recent)), [recent]);

    // The live reload only brings the latest batch, so a Hilo under an older Mensaje is patched here.
    // Not with useEcho: on unmount it leaves the user's channel and the live props stop listening too.
    useEffect(
        () =>
            router.on('live', (event) => {
                const { conversation_id, thread: summary } = event.detail.payload as MessageSent;
                if (conversation_id === conversation.id && summary) {
                    setMessages((current) =>
                        current.map((message) =>
                            message.id === summary.parent_id ? { ...message, thread: summary } : message,
                        ),
                    );
                }
            }),
        [conversation.id],
    );

    useEffect(() => {
        list.current?.scrollTo({ top: list.current.scrollHeight });
    }, [lastMessageId, outbox.outgoing.length]);

    useLayoutEffect(() => {
        const element = list.current;
        if (!threadOpen && element) {
            element.scrollTop = lastScrollTop.current ?? element.scrollHeight;
        }
    }, [threadOpen]);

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
        // A list hidden behind the Hilo on a narrow screen measures zero and would load every batch.
        if (element && element.clientHeight > 0 && element.scrollHeight <= element.clientHeight) {
            void loadOlder();
        }
    }, [loadOlder, threadOpen]);

    return (
        <AppLayout title={participant.name}>
            <div className="flex h-full gap-6">
                <div className={`min-w-0 flex-1 flex-col gap-4 ${thread ? 'hidden md:flex' : 'flex'}`}>
                    {loadingOlder && <p className="text-center text-xs text-zinc-500">Cargando Mensajes anteriores…</p>}
                    <ol
                        ref={list}
                        onScroll={(event) => {
                            lastScrollTop.current = event.currentTarget.scrollTop;
                            if (event.currentTarget.scrollTop < LOAD_OLDER_THRESHOLD) {
                                void loadOlder();
                            }
                        }}
                        onKeyDown={moveBetweenMessages}
                        className="scrollbar-none flex min-w-0 flex-1 flex-col gap-1 overflow-x-hidden overflow-y-auto pt-4"
                    >
                        {messages.length === 0 && outbox.outgoing.length === 0 && (
                            <li className="text-sm text-zinc-600">Aún no hay Mensajes. Escribe el primero.</li>
                        )}
                        {messages.map((message) => (
                            <MessageItem
                                key={message.id}
                                message={message}
                                onReply={() => router.visit(threadHref(conversation.id, message.id), threadVisit)}
                            >
                                {message.thread && (
                                    <Link
                                        href={threadHref(conversation.id, message.id)}
                                        {...threadVisit}
                                        className="self-start text-xs font-medium text-brand-700 hover:underline"
                                    >
                                        {`${message.thread.replies} ${message.thread.replies === 1 ? 'respuesta' : 'respuestas'} · última ${replyTime.format(new Date(message.thread.last_reply_at))}`}
                                    </Link>
                                )}
                            </MessageItem>
                        ))}
                        {outbox.outgoing.map((message) => (
                            <OutgoingItem
                                key={message.client_id}
                                message={message}
                                sender={myName}
                                onRetry={() => outbox.retry(message)}
                            />
                        ))}
                    </ol>

                    <Composer
                        ref={composer}
                        id="body"
                        label={`Mensaje para ${participant.name}`}
                        placeholder={`Enviar un mensaje a ${participant.name}`}
                        autoFocus
                        onDraftChange={typing.onDraftChange}
                        onArrowUpWhenEmpty={() =>
                            [...(list.current?.querySelectorAll<HTMLElement>('[data-message]') ?? [])].at(-1)?.focus()
                        }
                        onSend={(body) => {
                            typing.onSend();
                            outbox.send(body);
                        }}
                        above={
                            <p aria-live="polite" className="h-4 text-xs text-zinc-500">
                                {typing.otherIsTyping && `${participant.name} está escribiendo…`}
                            </p>
                        }
                    />
                </div>

                {thread && <ThreadPanel key={thread.parent.id} conversation={conversation} thread={thread} />}
            </div>
        </AppLayout>
    );
}

function ThreadPanel({ conversation, thread }: { conversation: Props['conversation']; thread: Thread }) {
    const myName = usePage().props.auth.user?.name;
    const composer = useRef<ComposerHandle>(null);
    const outbox = useOutbox(
        `${conversation.viewer_id}:${conversation.id}:${thread.parent.id}`,
        `/conversations/${conversation.id}/messages/${thread.parent.id}/replies`,
        { onRejected: useCallback((body: string, error: string) => composer.current?.restore(body, error), []) },
    );

    return (
        <aside
            aria-label="Hilo"
            className="flex min-w-0 flex-1 flex-col gap-4 md:max-w-md md:border-l md:border-zinc-200 md:pl-6"
        >
            <header className="flex items-center justify-between">
                <h2 className="font-bold">Hilo</h2>
                <Link
                    href={threadHref(conversation.id)}
                    {...threadVisit}
                    aria-label="Cerrar el Hilo"
                    title="Cerrar"
                    className="rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100"
                >
                    <CloseIcon />
                </Link>
            </header>
            <ol className="scrollbar-none flex min-w-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto">
                <MessageItem message={thread.parent} />
                <li aria-hidden className="border-t border-zinc-200" />
                {thread.replies.map((reply) => (
                    <MessageItem key={reply.id} message={reply} />
                ))}
                {outbox.outgoing.map((message) => (
                    <OutgoingItem
                        key={message.client_id}
                        message={message}
                        sender={myName}
                        onRetry={() => outbox.retry(message)}
                    />
                ))}
            </ol>
            <Composer
                ref={composer}
                id="reply-body"
                label="Respuesta en el Hilo"
                placeholder="Responder…"
                autoFocus
                onSend={outbox.send}
            />
        </aside>
    );
}

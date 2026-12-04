import { Link, router, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';

import { CloseIcon } from '@/components/icons';
import Composer, { type ComposerHandle } from '@/components/Composer';
import { MessageItem, OutgoingItem, type Message, type Participant } from '@/components/MessageItem';
import { MessagesWithUnread } from '@/components/MessagesWithUnread';
import { threadHref } from '@/components/threadHref';
import { type MessageSent } from '@/components/useMessageNotices';
import { useFileDrop } from '@/components/useFileDrop';
import { useOutbox } from '@/components/useOutbox';
import { useTypingIndicator } from '@/components/useTypingIndicator';
import AppLayout from '@/layouts/AppLayout';

type Thread = { parent: Message; replies: Message[]; first_unread_reply_id: number | null };

type Props = {
    conversation: { id: number; viewer_id: number };
    participant: Participant;
    messages: Message[];
    has_older: boolean;
    first_unread_message_id: number | null;
    thread: Thread | null;
};

type History = { messages: Message[]; has_older: boolean };

const LOAD_OLDER_THRESHOLD = 100;

const dropHighlight = 'rounded-md outline-2 -outline-offset-2 outline-dashed outline-zinc-400';

// The `md` breakpoint, from which the Hilo sits beside the Conversación instead of covering it.
const sideBySide = () => window.matchMedia('(min-width: 768px)');

const replyTime = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

type Typing = ReturnType<typeof useTypingIndicator>;

function activityNotice(typing: Typing, name: string) {
    if (typing.otherIsRecording) {
        return `${name} está grabando una nota de audio…`;
    }

    return typing.otherIsTyping && `${name} está escribiendo…`;
}

// The Conversación and the Hilo each have their own Composer and outbox, wired the same way.
function useComposerOutbox(conversationId: number, key: string, url: string, typing: Typing, participantName: string) {
    const composer = useRef<ComposerHandle>(null);
    const drop = useFileDrop((files) => composer.current?.addFiles(files));
    const outbox = useOutbox(key, url, {
        attachmentsUrl: `/conversations/${conversationId}/attachments`,
        onRejected: useCallback((body: string, error: string) => composer.current?.restore(body, error), []),
    });
    const composerProps = {
        ref: composer,
        onDraftChange: typing.onDraftChange,
        onRecordingChange: typing.onRecordingChange,
        onSend: (body: string, files: File[]) => {
            typing.onSend();
            outbox.send(body, files);
        },
        onSendVoiceNote: outbox.sendVoiceNote,
        above: (
            <p aria-live="polite" className="h-4 text-xs text-zinc-500">
                {activityNotice(typing, participantName)}
            </p>
        ),
    };

    return { drop, outbox, composerProps };
}

function mergeById(current: Message[], incoming: Message[]) {
    const byId = new Map(current.map((message) => [message.id, message]));
    for (const message of incoming) {
        byId.set(message.id, message);
    }

    return [...byId.values()].sort((a, b) => a.id - b.id);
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
const threadVisit = { preserveState: true, preserveScroll: true, only: ['thread', 'conversations'] };

// The browser's Back restores the Mensajes without those that arrived since, so a Conversación that
// stayed on screen asks for them again. One the Usuario had left is not asked: the request would mark
// them read without showing which were new.
let pathOnScreen: string | null = null;
let restoredInPlace = false;
if (typeof window !== 'undefined') {
    window.addEventListener('popstate', () => {
        restoredInPlace = window.location.pathname === pathOnScreen;
    });
}

export default function Show(props: Props) {
    return <ConversationView key={props.conversation.id} {...props} />;
}

function ConversationView({
    conversation,
    participant,
    messages: recent,
    has_older,
    first_unread_message_id,
    thread,
}: Props) {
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
    const openThreadId = thread?.parent.id;
    const openThreadIdRef = useRef(openThreadId);
    openThreadIdRef.current = openThreadId;
    // Scroll events outrun re-renders, so the state alone would let the same batch be requested twice.
    const requestingOlder = useRef(false);
    const lastMessageId = messages.at(-1)?.id;
    const firstMessageId = messages.at(0)?.id;
    const lastIncomingMessageId = messages.findLast((message) => message.sender.id === participant.id)?.id;
    const typing = useTypingIndicator({
        conversationId: conversation.id,
        me: conversation.viewer_id,
        other: participant.id,
        lastIncomingMessageId,
    });
    const myName = usePage().props.auth.user?.name;
    const { drop, outbox, composerProps } = useComposerOutbox(
        conversation.id,
        `${conversation.viewer_id}:${conversation.id}`,
        `/conversations/${conversation.id}/messages`,
        typing,
        participant.name,
    );

    useEffect(() => setMessages((current) => mergeById(current, recent)), [recent]);

    // Not beside an open Hilo, where the request would also mark read Respuestas it does not bring.
    useEffect(() => {
        pathOnScreen = `/conversations/${conversation.id}`;
        if (restoredInPlace && !threadOpen) {
            router.reload({ only: ['messages', 'conversations'] });
        }
        restoredInPlace = false;

        return () => {
            pathOnScreen = null;
        };
    }, []);

    // The live reload only brings the latest batch, so a Hilo under an older Mensaje is patched here.
    // Not with useEcho: on unmount it leaves the user's channel and the live props stop listening too.
    useEffect(
        () =>
            router.on('live', (event) => {
                const { conversation_id, sender_id, thread: activity } = event.detail.payload as MessageSent;
                if (conversation_id !== conversation.id || !activity) {
                    return;
                }
                const unreadNow =
                    sender_id !== conversation.viewer_id && openThreadIdRef.current !== activity.parent_id;
                setMessages((current) =>
                    current.map((message) =>
                        message.id === activity.parent_id
                            ? { ...message, thread: { ...activity, unread: unreadNow || !!message.thread?.unread } }
                            : message,
                    ),
                );
            }),
        [conversation.id, conversation.viewer_id],
    );

    // Opening a Hilo reloads only the Hilo, so the Mensaje under it would keep showing «Sin leer».
    useEffect(() => {
        if (openThreadId === undefined) {
            return;
        }
        setMessages((current) =>
            current.map((message) =>
                message.id === openThreadId && message.thread
                    ? { ...message, thread: { ...message.thread, unread: false } }
                    : message,
            ),
        );
    }, [openThreadId]);

    // The server marks the Conversación read beside an open Hilo only when told it is on screen.
    useEffect(
        () =>
            router.on('before', (event) => {
                if (sideBySide().matches && event.detail.visit.url.pathname === `/conversations/${conversation.id}`) {
                    event.detail.visit.headers['X-Conversation-Visible'] = '1';
                }
            }),
        [conversation.id],
    );

    // A page that loads on the Hilo, or a window widened past the breakpoint, puts the Conversación
    // on screen without any request, so one is made to mark it read.
    useEffect(() => {
        if (!threadOpen) {
            return;
        }
        const query = sideBySide();
        const markReadWhenBeside = () => {
            if (query.matches) {
                router.reload({ only: ['conversations'] });
            }
        };
        markReadWhenBeside();
        query.addEventListener('change', markReadWhenBeside);

        return () => query.removeEventListener('change', markReadWhenBeside);
    }, [threadOpen]);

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
                <div
                    {...drop.props}
                    className={`min-w-0 flex-1 flex-col gap-4 ${thread ? 'hidden md:flex' : 'flex'} ${drop.active ? dropHighlight : ''}`}
                >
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
                        <MessagesWithUnread
                            messages={messages}
                            firstUnreadId={first_unread_message_id}
                            viewerId={conversation.viewer_id}
                            conversationId={conversation.id}
                            isCovered={() => threadOpen && !sideBySide().matches}
                            itemProps={(message) => ({
                                onReply: () => router.visit(threadHref(conversation.id, message.id), threadVisit),
                                children: message.thread && (
                                    <Link
                                        href={threadHref(conversation.id, message.id)}
                                        {...threadVisit}
                                        className="self-start text-xs font-medium text-brand-700 hover:underline"
                                    >
                                        {`${message.thread.replies} ${message.thread.replies === 1 ? 'respuesta' : 'respuestas'} · última ${replyTime.format(new Date(message.thread.last_reply_at))}`}
                                        {message.thread.unread && (
                                            <span className="ml-2 rounded-full bg-brand-700 px-2 py-0.5 text-white">
                                                Sin leer
                                            </span>
                                        )}
                                    </Link>
                                ),
                            })}
                        />
                        {outbox.outgoing.map((message) => (
                            <OutgoingItem key={message.client_id} message={message} sender={myName} outbox={outbox} />
                        ))}
                    </ol>

                    <Composer
                        {...composerProps}
                        id="body"
                        label={`Mensaje para ${participant.name}`}
                        placeholder={`Enviar un mensaje a ${participant.name}`}
                        autoFocus
                        onArrowUpWhenEmpty={() =>
                            [...(list.current?.querySelectorAll<HTMLElement>('[data-message]') ?? [])].at(-1)?.focus()
                        }
                    />
                </div>

                {thread && (
                    <ThreadPanel
                        key={thread.parent.id}
                        conversation={conversation}
                        participant={participant}
                        thread={thread}
                    />
                )}
            </div>
        </AppLayout>
    );
}

function ThreadPanel({
    conversation,
    participant,
    thread,
}: {
    conversation: Props['conversation'];
    participant: Participant;
    thread: Thread;
}) {
    const typing = useTypingIndicator({
        conversationId: conversation.id,
        me: conversation.viewer_id,
        other: participant.id,
        threadId: thread.parent.id,
        lastIncomingMessageId: thread.replies.findLast((reply) => reply.sender.id === participant.id)?.id,
    });
    const myName = usePage().props.auth.user?.name;
    const { drop, outbox, composerProps } = useComposerOutbox(
        conversation.id,
        `${conversation.viewer_id}:${conversation.id}:${thread.parent.id}`,
        `/conversations/${conversation.id}/messages/${thread.parent.id}/replies`,
        typing,
        participant.name,
    );

    return (
        <aside
            aria-label="Hilo"
            {...drop.props}
            className={`flex min-w-0 flex-1 flex-col gap-4 md:max-w-md md:border-l md:border-zinc-200 md:pl-6 ${drop.active ? dropHighlight : ''}`}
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
                <MessagesWithUnread
                    messages={thread.replies}
                    firstUnreadId={thread.first_unread_reply_id}
                    viewerId={conversation.viewer_id}
                    conversationId={conversation.id}
                    threadId={thread.parent.id}
                />
                {outbox.outgoing.map((message) => (
                    <OutgoingItem key={message.client_id} message={message} sender={myName} outbox={outbox} />
                ))}
            </ol>
            <Composer
                {...composerProps}
                id="reply-body"
                label="Respuesta en el Hilo"
                placeholder="Responder…"
                autoFocus
            />
        </aside>
    );
}

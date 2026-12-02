import { Form } from '@inertiajs/react';
import { useEffect, useRef, type KeyboardEvent } from 'react';

import AppLayout from '@/layouts/AppLayout';

type Participant = { id: number; name: string; email: string };
type Message = { id: number; body: string; sender: Participant; sent_at: string };

type Props = { conversation: { id: number }; participant: Participant; messages: Message[] };

const sentAt = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
    }
}

export default function Show({ conversation, participant, messages }: Props) {
    const list = useRef<HTMLOListElement>(null);
    const lastMessageId = messages.at(-1)?.id;

    useEffect(() => {
        list.current?.scrollTo({ top: list.current.scrollHeight });
    }, [lastMessageId]);

    return (
        <AppLayout title={participant.name}>
            <div className="flex h-full flex-col gap-4">
                <ol ref={list} className="flex flex-1 flex-col gap-3 overflow-y-auto">
                    {messages.length === 0 && (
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
                </ol>

                <Form
                    action={`/conversations/${conversation.id}/messages`}
                    method="post"
                    resetOnSuccess
                    options={{ preserveScroll: true }}
                    className="flex flex-col gap-1"
                >
                    {({ errors }) => (
                        <>
                            <label htmlFor="body" className="sr-only">
                                Mensaje para {participant.name}
                            </label>
                            <textarea
                                id="body"
                                name="body"
                                rows={2}
                                required
                                autoFocus
                                onKeyDown={sendOnEnter}
                                placeholder={`Enviar un mensaje a ${participant.name}`}
                                className="w-full resize-none rounded-md border border-zinc-300 px-3 py-2 text-sm"
                            />
                            {errors.body && <p className="text-sm text-red-600">{errors.body}</p>}
                        </>
                    )}
                </Form>
            </div>
        </AppLayout>
    );
}

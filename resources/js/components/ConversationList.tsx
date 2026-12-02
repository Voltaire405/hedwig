import { Link, usePage } from '@inertiajs/react';

export type ConversationSummary = {
    id: number;
    participant: { id: number; name: string; myself: boolean };
    last_message: { body: string; mine: boolean; sent_at: string };
    unread: number;
};

const time = new Intl.DateTimeFormat('es', { timeStyle: 'short' });
const weekday = new Intl.DateTimeFormat('es', { weekday: 'long' });
const day = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' });
const sixDays = 6 * 24 * 60 * 60 * 1000;

function lastActivity(sentAt: string) {
    const date = new Date(sentAt);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) return time.format(date);
    if (now.getTime() - date.getTime() < sixDays) return weekday.format(date);
    return day.format(date);
}

export default function ConversationList({ conversations }: { conversations: ConversationSummary[] }) {
    const current = usePage().url.split('?')[0];

    return (
        <section className="flex flex-col gap-1">
            <h2 className="px-3 text-sm font-medium text-brand-200">Mensajes directos</h2>
            {conversations.length === 0 && <p className="px-3 text-sm text-brand-300">Aún no tienes Conversaciones</p>}
            <ul className="flex flex-col">
                {conversations.map((conversation) => {
                    const href = `/conversations/${conversation.id}`;
                    const unread = conversation.unread > 0;

                    return (
                        <li key={conversation.id}>
                            <Link
                                href={href}
                                aria-current={href === current ? 'page' : undefined}
                                className={`flex flex-col gap-0.5 rounded-md px-3 py-2 ${
                                    href === current ? 'bg-brand-100 text-brand-900' : 'hover:bg-white/10'
                                }`}
                            >
                                <span className="flex items-baseline gap-2">
                                    <span
                                        className={`flex-1 truncate ${unread ? 'font-bold text-white' : 'font-medium'}`}
                                    >
                                        {conversation.participant.name}
                                        {conversation.participant.myself && ' (tú)'}
                                    </span>
                                    <time
                                        dateTime={conversation.last_message.sent_at}
                                        className="shrink-0 text-xs opacity-75"
                                    >
                                        {lastActivity(conversation.last_message.sent_at)}
                                    </time>
                                </span>
                                <span className="flex items-center gap-2">
                                    <span className="line-clamp-2 flex-1 text-sm break-words opacity-90">
                                        {conversation.last_message.mine && 'Tú: '}
                                        {conversation.last_message.body}
                                    </span>
                                    {unread && (
                                        <span
                                            aria-label={`${conversation.unread} sin leer`}
                                            className="shrink-0 rounded-full bg-red-600 px-1.5 text-xs font-bold text-white"
                                        >
                                            {conversation.unread}
                                        </span>
                                    )}
                                </span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

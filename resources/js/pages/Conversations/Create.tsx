import { Form } from '@inertiajs/react';

import Button from '@/components/Button';
import AppLayout from '@/layouts/AppLayout';

type Participant = { id: number; name: string; email: string };

export default function Create({ query, users }: { query: string; users: Participant[] }) {
    return (
        <AppLayout title="Mensajes directos">
            <div className="flex max-w-md flex-col gap-4">
                <Form method="get" action="/conversations/create" className="flex gap-2">
                    <label className="sr-only" htmlFor="q">
                        Buscar Usuario
                    </label>
                    <input
                        id="q"
                        name="q"
                        type="search"
                        defaultValue={query}
                        placeholder="Nombre o email"
                        autoFocus
                        className="w-full rounded-md border border-zinc-300 px-3 py-1.5 text-sm"
                    />
                    <Button type="submit">Buscar</Button>
                </Form>

                {query !== '' && users.length === 0 && (
                    <p className="text-sm text-zinc-600">No hay Usuarios que coincidan</p>
                )}

                <ul className="flex flex-col divide-y divide-zinc-200">
                    {users.map((user) => (
                        <li key={user.id}>
                            <Form action="/conversations" method="post">
                                <input type="hidden" name="user_id" value={user.id} />
                                <button
                                    type="submit"
                                    className="flex w-full flex-col items-start px-2 py-2 text-left hover:bg-zinc-100"
                                >
                                    <span className="text-sm font-medium">{user.name}</span>
                                    <span className="text-xs text-zinc-600">{user.email}</span>
                                </button>
                            </Form>
                        </li>
                    ))}
                </ul>
            </div>
        </AppLayout>
    );
}

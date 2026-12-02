import { router, usePage } from '@inertiajs/react';
import { useEffect, useState, type KeyboardEvent } from 'react';

import { SearchIcon } from '@/components/icons';

type Participant = { id: number; name: string; email: string };

const typingPause = 200;

export default function UserSearch() {
    const { name } = usePage().props;
    const [query, setQuery] = useState('');
    const [users, setUsers] = useState<Participant[] | null>(null);
    const [selected, setSelected] = useState(0);
    const [focused, setFocused] = useState(false);
    const showResults = focused && users !== null;

    useEffect(() => {
        const term = query.trim();
        if (term === '') {
            setUsers(null);
            return;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            const response = await fetch(`/users?q=${encodeURIComponent(term)}`, {
                headers: { Accept: 'application/json' },
                signal: controller.signal,
            });
            if (response.ok) {
                setUsers(await response.json());
                setSelected(0);
            }
        }, typingPause);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [query]);

    function open(user: Participant) {
        setQuery('');
        router.post('/conversations', { user_id: user.id });
    }

    function navigate(event: KeyboardEvent<HTMLInputElement>) {
        if (!users?.length) return;
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setSelected((index) => (index + 1) % users.length);
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setSelected((index) => (index - 1 + users.length) % users.length);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            open(users[selected]);
        } else if (event.key === 'Escape') {
            setQuery('');
        }
    }

    return (
        <div className="relative w-full max-w-2xl">
            <label className="flex items-center gap-2 rounded-md bg-white/15 px-3 py-2 text-sm text-brand-100 md:py-1.5">
                <SearchIcon />
                <span className="sr-only">Buscar Usuarios</span>
                <input
                    type="search"
                    role="combobox"
                    aria-expanded={showResults}
                    aria-controls="user-search-results"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    onKeyDown={navigate}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    placeholder={`Buscar en ${name}`}
                    className="w-full bg-transparent placeholder:text-brand-200 focus:outline-none"
                />
            </label>

            {showResults && (
                <ul
                    id="user-search-results"
                    role="listbox"
                    className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg bg-white py-1 text-zinc-900 shadow-lg"
                >
                    {users.length === 0 && (
                        <li className="px-4 py-2 text-sm text-zinc-600">No hay Usuarios que coincidan</li>
                    )}
                    {users.map((user, index) => (
                        <li
                            key={user.id}
                            role="option"
                            aria-selected={index === selected}
                            onMouseEnter={() => setSelected(index)}
                            onMouseDown={(event) => {
                                event.preventDefault();
                                open(user);
                            }}
                            className={`cursor-pointer px-4 py-2 text-sm ${index === selected ? 'bg-zinc-100' : ''}`}
                        >
                            <span className="font-medium">{user.name}</span>
                            <span className="text-zinc-600"> · {user.email}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

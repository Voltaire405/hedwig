import { Head, Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

import Logo from '@/components/Logo';

interface Props {
    title: string;
    children: ReactNode;
}

export default function AppLayout({ title, children }: Props) {
    const { name, auth, can } = usePage().props;

    return (
        <>
            <Head title={title} />
            <div className="min-h-screen bg-brand-25 text-zinc-900">
                <header className="border-b border-zinc-200 bg-white">
                    <div className="mx-auto flex max-w-5xl items-center justify-between gap-6 px-6 py-4">
                        <Link href="/">
                            <Logo alt={name} height={32} />
                        </Link>
                        <nav className="flex items-center gap-4 text-sm">
                            <span className="font-medium">{auth.user?.name}</span>
                            {can.createUser && (
                                <Link href="/users/create" className="text-zinc-600 hover:text-brand-700">
                                    Crear cuenta
                                </Link>
                            )}
                            <Link href="/password/edit" className="text-zinc-600 hover:text-brand-700">
                                Cambiar contraseña
                            </Link>
                            <Link
                                href="/logout"
                                method="delete"
                                as="button"
                                className="text-zinc-600 hover:text-brand-700"
                            >
                                Cerrar sesión
                            </Link>
                        </nav>
                    </div>
                </header>
                <main className="mx-auto max-w-5xl px-6 py-10">{children}</main>
            </div>
        </>
    );
}

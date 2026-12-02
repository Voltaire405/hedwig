import { Head, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

import Logo from '@/components/Logo';

interface Props {
    title: string;
    children: ReactNode;
}

export default function GuestLayout({ title, children }: Props) {
    const { name } = usePage().props;

    return (
        <>
            <Head title={title} />
            <div className="flex min-h-screen items-center justify-center bg-brand-25 px-6 text-zinc-900">
                <main className="w-full max-w-sm rounded-lg border border-zinc-200 bg-white p-8 shadow-sm">
                    <h1 className="mb-6 flex justify-center">
                        <Logo alt={name} height={32} />
                    </h1>
                    {children}
                </main>
            </div>
        </>
    );
}

import { usePage } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';

export default function Home() {
    const { auth } = usePage().props;

    return (
        <AppLayout title="Inicio">
            <h1 className="text-2xl font-semibold">Hola, {auth.user?.name}</h1>
        </AppLayout>
    );
}

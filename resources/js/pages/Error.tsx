import { usePage } from '@inertiajs/react';

import { useMessageNotices } from '@/components/useMessageNotices';
import AppLayout from '@/layouts/AppLayout';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    // A shared prop that fails to resolve is left out of the error page.
    const signedIn = Boolean(usePage().props.auth?.user);

    if (!signedIn) {
        return <BareError error={error} />;
    }

    return (
        <AppLayout title="Error">
            <div className="flex h-full items-center justify-center">
                <ErrorMessage error={error} />
            </div>
        </AppLayout>
    );
}

function BareError({ error }: Props) {
    useMessageNotices();

    return (
        <main className="flex min-h-screen items-center justify-center bg-white px-6 text-[#1b1b18]">
            <ErrorMessage error={error} />
        </main>
    );
}

function ErrorMessage({ error }: Props) {
    return (
        <div className="flex items-center gap-4 text-[#706f6c]">
            <span className="border-r border-[#1b1b18]/10 pr-4 text-lg font-medium text-[#1b1b18]">{error.status}</span>
            <p className="text-sm">{error.message}</p>
        </div>
    );
}

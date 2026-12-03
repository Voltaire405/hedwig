import { router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

import { CloseIcon } from '@/components/icons';

type Permission = NotificationPermission | 'unsupported';

function currentPermission(): Permission {
    return 'Notification' in window ? Notification.permission : 'unsupported';
}

export default function NotificationPrompt() {
    const { notificationPrompt } = usePage().props;
    // Unknown until mounted: the server render has no browser to ask.
    const [permission, setPermission] = useState<Permission>('unsupported');

    // The user can allow or block notifications from the browser's own controls, outside this page.
    useEffect(() => {
        setPermission(currentPermission());
        if (!('Notification' in window)) {
            return;
        }
        const refresh = () => setPermission(currentPermission());
        let status: PermissionStatus | undefined;
        void navigator.permissions?.query({ name: 'notifications' }).then((result) => {
            status = result;
            status.addEventListener('change', refresh);
        });

        return () => status?.removeEventListener('change', refresh);
    }, []);

    if (!notificationPrompt || permission === 'unsupported' || permission === 'granted') {
        return null;
    }

    const activate = async () => setPermission(await Notification.requestPermission());
    const dismiss = () => router.delete('/notification-prompt', { preserveScroll: true, preserveState: true });

    return (
        <div
            role="status"
            className="flex items-center gap-3 border-b border-zinc-200 bg-brand-50 px-4 py-2 text-sm text-zinc-800 md:px-6"
        >
            {permission === 'default' ? (
                <>
                    <span className="flex-1">
                        Recibe un aviso cuando te llegue un Mensaje y no estés mirando Hedwig.
                    </span>
                    <button
                        type="button"
                        onClick={activate}
                        className="rounded-md bg-brand-700 px-3 py-1 font-medium text-white hover:bg-brand-800"
                    >
                        Activar notificaciones
                    </button>
                </>
            ) : (
                <span className="flex-1">
                    Las notificaciones de Hedwig están bloqueadas. Actívalas desde la configuración de tu navegador para
                    este sitio.
                </span>
            )}
            <button
                type="button"
                onClick={dismiss}
                aria-label="Cerrar"
                className="rounded p-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-800"
            >
                <CloseIcon />
            </button>
        </div>
    );
}

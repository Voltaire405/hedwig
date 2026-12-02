import { Form, router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

import Button from '@/components/Button';
import Field from '@/components/Field';
import AppLayout from '@/layouts/AppLayout';
import type { Account, Role } from '@/types';

const roleNames: Record<Role, string> = {
    employee: 'Empleado',
    admin: 'Administrador',
};

const secondaryButton = 'rounded-md border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100';

const leaveWarning = 'Si sales, la contraseña se perderá y no podrá volver a verse. ¿Salir de todos modos?';

function discardAccount() {
    router.flash(({ account: _discarded, ...rest }) => rest);
}

export default function Create() {
    const { account } = usePage().flash;

    return (
        <AppLayout title="Crear cuenta">
            <div className="flex max-w-md flex-col gap-6">
                <h1 className="text-2xl font-semibold">Crear cuenta</h1>

                <Form action="/users" method="post" resetOnSuccess className="flex flex-col gap-4">
                    {({ errors, processing }) => (
                        <>
                            <Field name="name" label="Nombre" type="text" required autoFocus error={errors.name} />

                            <Field name="email" label="Email" type="email" required error={errors.email} />

                            <fieldset className="flex flex-col gap-1">
                                <legend className="text-sm font-medium">Rol</legend>
                                {(Object.keys(roleNames) as Role[]).map((role) => (
                                    <label key={role} className="flex items-center gap-2 text-sm">
                                        <input name="role" type="radio" value={role} required />
                                        {roleNames[role]}
                                    </label>
                                ))}
                                {errors.role && <p className="text-sm text-red-600">{errors.role}</p>}
                            </fieldset>

                            <Button type="submit" disabled={processing}>
                                Crear cuenta
                            </Button>
                        </>
                    )}
                </Form>
            </div>

            {account && <AccountSummary account={account} onConfirm={discardAccount} />}
        </AppLayout>
    );
}

function summaryText(account: Account) {
    return [
        `Nombre: ${account.name}`,
        `Email: ${account.email}`,
        `Rol: ${roleNames[account.role]}`,
        `Contraseña: ${account.password}`,
        `Inicio de sesión: ${account.login_url}`,
    ].join('\n');
}

function AccountSummary({ account, onConfirm }: { account: Account; onConfirm: () => void }) {
    const [passwordVisible, setPasswordVisible] = useState(false);
    const [copy, setCopy] = useState<'pending' | 'copied' | 'failed'>('pending');

    useEffect(() => guardUntilConfirmed(onConfirm), [onConfirm]);

    async function copySummary() {
        try {
            await navigator.clipboard.writeText(summaryText(account));
            setCopy('copied');
        } catch {
            setCopy('failed');
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-6">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="account-summary-title"
                className="flex w-full max-w-md flex-col gap-4 rounded-lg bg-white p-6 shadow-xl"
            >
                <h2 id="account-summary-title" className="text-lg font-semibold">
                    Cuenta creada
                </h2>
                <p className="text-sm text-zinc-600">
                    Envía estos datos al empleado. La contraseña no volverá a mostrarse cuando cierres este resumen.
                </p>

                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                    <dt className="font-medium">Nombre</dt>
                    <dd>{account.name}</dd>
                    <dt className="font-medium">Email</dt>
                    <dd>{account.email}</dd>
                    <dt className="font-medium">Rol</dt>
                    <dd>{roleNames[account.role]}</dd>
                    <dt className="font-medium">Contraseña</dt>
                    <dd className="flex items-center gap-2">
                        <span className="font-mono">{passwordVisible ? account.password : '•'.repeat(16)}</span>
                        <button
                            type="button"
                            onClick={() => setPasswordVisible(!passwordVisible)}
                            className={secondaryButton}
                        >
                            {passwordVisible ? 'Ocultar' : 'Mostrar'}
                        </button>
                    </dd>
                    <dt className="font-medium">Inicio de sesión</dt>
                    <dd className="break-all">{account.login_url}</dd>
                </dl>

                {copy === 'failed' && (
                    <p role="alert" className="text-sm text-red-600">
                        No se pudo copiar; cópialo a mano.
                    </p>
                )}

                <div className="flex items-center justify-between gap-4">
                    <button type="button" onClick={() => void copySummary()} className={secondaryButton}>
                        {copy === 'copied' ? 'Copiado' : 'Copiar'}
                    </button>
                    <Button type="button" onClick={onConfirm}>
                        Confirmar y cerrar
                    </Button>
                </div>
            </div>
        </div>
    );
}

function guardUntilConfirmed(discard: () => void) {
    const summaryState: unknown = window.history.state;
    const summaryUrl = window.location.href;
    const listeners = new AbortController();
    const stopBlockingVisits = router.on('before', (event) => event.preventDefault());
    let guardsOwnEntry = true;

    function stopGuarding() {
        listeners.abort();
        stopBlockingVisits();
    }

    function leave() {
        stopGuarding();
        discard();
    }

    function pushSummaryEntry() {
        window.history.pushState(summaryState, '', summaryUrl);
    }

    // popstate cannot be cancelled, so the summary sits on an extra history entry that is pushed
    // again when the Administrador stays.
    function confirmLeaving(event: Event) {
        const landedOnOwnEntry = window.location.href === summaryUrl;

        if (!window.confirm(leaveWarning)) {
            event.preventDefault();
            guardsOwnEntry = landedOnOwnEntry;
            pushSummaryEntry();
            return;
        }

        leave();

        if (landedOnOwnEntry) {
            window.history.back();
        }
    }

    pushSummaryEntry();
    window.addEventListener('beforeunload', (event) => event.preventDefault(), { signal: listeners.signal });
    // The browser may keep the page in its back-forward cache after the Administrador accepts
    // leaving, and going back would then show the password again.
    window.addEventListener('pagehide', leave, { signal: listeners.signal });
    document.addEventListener('hedwig:popstate', confirmLeaving, { signal: listeners.signal });

    return () => {
        if (listeners.signal.aborted) {
            return;
        }

        stopGuarding();

        if (guardsOwnEntry) {
            window.history.back();
        }
    };
}

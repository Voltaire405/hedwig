import { Form, router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

import AppLayout from '@/layouts/AppLayout';
import type { Role } from '@/types';

interface Account {
    name: string;
    email: string;
    role: Role;
    password: string;
    login_url: string;
}

const roleNames: Record<Role, string> = {
    employee: 'Empleado',
    admin: 'Administrador',
};

const input = 'w-full rounded-md border border-zinc-300 px-3 py-2 focus:border-zinc-500 focus:outline-none';
const button = 'rounded-md bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700 disabled:opacity-50';
const secondaryButton = 'rounded-md border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100';

const leaveWarning = 'Si sales, la contraseña se perderá y no podrá volver a verse. ¿Salir de todos modos?';

function isAccount(value: unknown): value is Account {
    return typeof value === 'object' && value !== null && 'password' in value;
}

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
                            <div className="flex flex-col gap-1">
                                <label htmlFor="name" className="text-sm font-medium">
                                    Nombre
                                </label>
                                <input id="name" name="name" type="text" required autoFocus className={input} />
                                {errors.name && <p className="text-sm text-red-600">{errors.name}</p>}
                            </div>

                            <div className="flex flex-col gap-1">
                                <label htmlFor="email" className="text-sm font-medium">
                                    Email
                                </label>
                                <input id="email" name="email" type="email" required className={input} />
                                {errors.email && <p className="text-sm text-red-600">{errors.email}</p>}
                            </div>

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

                            <button type="submit" disabled={processing} className={button}>
                                Crear cuenta
                            </button>
                        </>
                    )}
                </Form>
            </div>

            {isAccount(account) && <AccountSummary account={account} onConfirm={discardAccount} />}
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
    const [copied, setCopied] = useState(false);

    useEffect(() => guardUntilConfirmed(onConfirm), [onConfirm]);

    async function copy() {
        await navigator.clipboard.writeText(summaryText(account));
        setCopied(true);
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

                <div className="flex items-center justify-between gap-4">
                    <button type="button" onClick={() => void copy()} className={secondaryButton}>
                        {copied ? 'Copiado' : 'Copiar'}
                    </button>
                    <button type="button" onClick={onConfirm} className={button}>
                        Confirmar y cerrar
                    </button>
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
    let guarding = true;
    let guardsOwnEntry = true;

    function stopGuarding() {
        guarding = false;
        listeners.abort();
        stopBlockingVisits();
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

        stopGuarding();
        discard();

        if (landedOnOwnEntry) {
            window.history.back();
        }
    }

    // The browser may keep the page in its back-forward cache after the Administrador accepts
    // leaving, and going back would then show the password again.
    function discardOnUnload() {
        stopGuarding();
        discard();
    }

    pushSummaryEntry();
    window.addEventListener('beforeunload', (event) => event.preventDefault(), { signal: listeners.signal });
    window.addEventListener('pagehide', discardOnUnload, { signal: listeners.signal });
    document.addEventListener('hedwig:popstate', confirmLeaving, { signal: listeners.signal });

    return () => {
        if (guarding) {
            stopGuarding();

            if (guardsOwnEntry) {
                window.history.back();
            }
        }
    };
}

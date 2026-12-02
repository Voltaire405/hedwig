import { Form, usePage } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';

const input = 'w-full rounded-md border border-zinc-300 px-3 py-2 focus:border-zinc-500 focus:outline-none';

const fields = [
    { name: 'current_password', label: 'Contraseña actual', autoComplete: 'current-password' },
    { name: 'password', label: 'Nueva contraseña', autoComplete: 'new-password' },
    { name: 'password_confirmation', label: 'Confirmar nueva contraseña', autoComplete: 'new-password' },
] as const;

export default function Edit() {
    const { status } = usePage().flash;

    return (
        <AppLayout title="Cambiar contraseña">
            <div className="flex max-w-md flex-col gap-6">
                <h1 className="text-2xl font-semibold">Cambiar contraseña</h1>

                {typeof status === 'string' && (
                    <p role="status" className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-800">
                        {status}
                    </p>
                )}

                <Form action="/password" method="put" resetOnSuccess resetOnError className="flex flex-col gap-4">
                    {({ errors, processing }) => (
                        <>
                            {fields.map(({ name, label, autoComplete }) => (
                                <div key={name} className="flex flex-col gap-1">
                                    <label htmlFor={name} className="text-sm font-medium">
                                        {label}
                                    </label>
                                    <input
                                        id={name}
                                        name={name}
                                        type="password"
                                        autoComplete={autoComplete}
                                        required
                                        className={input}
                                    />
                                    {errors[name] && <p className="text-sm text-red-600">{errors[name]}</p>}
                                </div>
                            ))}

                            <button
                                type="submit"
                                disabled={processing}
                                className="rounded-md bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                            >
                                Cambiar contraseña
                            </button>
                        </>
                    )}
                </Form>
            </div>
        </AppLayout>
    );
}

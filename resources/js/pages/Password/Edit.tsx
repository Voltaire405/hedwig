import { Form, usePage } from '@inertiajs/react';

import Button from '@/components/Button';
import Field from '@/components/Field';
import AppLayout from '@/layouts/AppLayout';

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

                {status && (
                    <p role="status" className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-800">
                        {status}
                    </p>
                )}

                <Form action="/password" method="put" resetOnSuccess resetOnError className="flex flex-col gap-4">
                    {({ errors, processing }) => (
                        <>
                            {fields.map(({ name, label, autoComplete }) => (
                                <Field
                                    key={name}
                                    name={name}
                                    label={label}
                                    type="password"
                                    autoComplete={autoComplete}
                                    required
                                    error={errors[name]}
                                />
                            ))}

                            <Button type="submit" disabled={processing}>
                                Cambiar contraseña
                            </Button>
                        </>
                    )}
                </Form>
            </div>
        </AppLayout>
    );
}

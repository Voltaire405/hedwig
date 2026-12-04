import Button from '@/components/Button';
import Field from '@/components/Field';
import ValidatedForm from '@/components/ValidatedForm';
import GuestLayout from '@/layouts/GuestLayout';

export default function Register({ confirmation_mismatch }: { confirmation_mismatch: string }) {
    return (
        <GuestLayout title="Crear la primera cuenta">
            <p className="mb-6 text-sm text-zinc-600">
                Aún no hay ninguna cuenta. La que crees ahora será la del Administrador.
            </p>
            <ValidatedForm
                action="/register"
                method="post"
                resetOnError={['password', 'password_confirmation']}
                confirmationMismatchNotice={confirmation_mismatch}
                className="flex flex-col gap-4"
            >
                {({ errors, processing }) => (
                    <>
                        <Field
                            name="name"
                            label="Nombre"
                            type="text"
                            autoComplete="name"
                            required
                            autoFocus
                            error={errors.name}
                        />

                        <Field
                            name="email"
                            label="Email"
                            type="email"
                            autoComplete="username"
                            required
                            error={errors.email}
                        />

                        <Field
                            name="password"
                            label="Contraseña"
                            type="password"
                            autoComplete="new-password"
                            required
                            hint="Entre 8 y 64 caracteres (menos con tildes, eñes o emojis), con mayúsculas, minúsculas, números y símbolos."
                            error={errors.password}
                        />

                        <Field
                            name="password_confirmation"
                            label="Confirmar contraseña"
                            type="password"
                            autoComplete="new-password"
                            required
                            error={errors.password_confirmation}
                        />

                        <Button type="submit" disabled={processing}>
                            Crear cuenta
                        </Button>
                    </>
                )}
            </ValidatedForm>
        </GuestLayout>
    );
}

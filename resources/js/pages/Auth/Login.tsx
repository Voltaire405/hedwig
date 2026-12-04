import Button from '@/components/Button';
import Field from '@/components/Field';
import ValidatedForm from '@/components/ValidatedForm';
import GuestLayout from '@/layouts/GuestLayout';

export default function Login() {
    return (
        <GuestLayout title="Iniciar sesión">
            <ValidatedForm action="/login" method="post" resetOnError={['password']} className="flex flex-col gap-4">
                {({ errors, processing }) => (
                    <>
                        <Field
                            name="email"
                            label="Email"
                            type="email"
                            autoComplete="username"
                            required
                            autoFocus
                            error={errors.email}
                        />

                        <Field
                            name="password"
                            label="Contraseña"
                            type="password"
                            autoComplete="current-password"
                            required
                            error={errors.password}
                        />

                        <label className="flex items-center gap-2 text-sm">
                            <input name="remember" type="checkbox" />
                            Recordarme
                        </label>

                        <Button type="submit" disabled={processing}>
                            Iniciar sesión
                        </Button>
                    </>
                )}
            </ValidatedForm>
        </GuestLayout>
    );
}

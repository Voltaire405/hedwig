import AppLayout from '@/layouts/AppLayout';

export default function Index() {
    return (
        <AppLayout title="Mensajes directos">
            <p className="text-sm text-zinc-600">
                Elige una Conversación o busca a alguien en el buscador para escribirle.
            </p>
        </AppLayout>
    );
}

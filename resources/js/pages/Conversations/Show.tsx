import AppLayout from '@/layouts/AppLayout';

type Participant = { id: number; name: string; email: string };

export default function Show({ participant }: { participant: Participant }) {
    return (
        <AppLayout title={participant.name}>
            <p className="text-sm text-zinc-600">Aún no hay Mensajes. Escribe el primero.</p>
        </AppLayout>
    );
}

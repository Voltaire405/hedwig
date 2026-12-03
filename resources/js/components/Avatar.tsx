export function initial(text: string | undefined) {
    return text?.trim().charAt(0).toUpperCase() ?? '?';
}

export default function Avatar({ name, className = '' }: { name?: string; className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={`flex shrink-0 items-center justify-center rounded-lg bg-brand-300 font-bold text-brand-950 ${className}`}
        >
            {initial(name)}
        </span>
    );
}

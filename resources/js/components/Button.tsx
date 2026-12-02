import type { ButtonHTMLAttributes } from 'react';

export default function Button(props: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'>) {
    return (
        <button
            className="rounded-md bg-brand-700 px-4 py-2 font-medium text-white hover:bg-brand-800 disabled:opacity-50"
            {...props}
        />
    );
}

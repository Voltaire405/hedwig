import {
    useImperativeHandle,
    useRef,
    useState,
    type FormEvent,
    type KeyboardEvent,
    type ReactNode,
    type Ref,
} from 'react';

const MAX_MESSAGE_LENGTH = 4000;

export type ComposerHandle = { restore: (body: string, error: string) => void };

type Props = {
    id: string;
    label: string;
    placeholder: string;
    onSend: (body: string) => void;
    onDraftChange?: (text: string) => void;
    onArrowUpWhenEmpty?: () => void;
    above?: ReactNode;
    autoFocus?: boolean;
    ref?: Ref<ComposerHandle>;
};

// Counted by code point, as the server's length rule does; the textarea's own `maxLength` counts
// UTF-16 units and would stop an emoji-heavy Mensaje short of the limit.
function fitToLimit(field: HTMLTextAreaElement) {
    // oxlint-disable-next-line typescript/no-misused-spread
    const characters = [...field.value];
    if (characters.length > MAX_MESSAGE_LENGTH) {
        field.value = characters.slice(0, MAX_MESSAGE_LENGTH).join('');
    }

    return Math.min(characters.length, MAX_MESSAGE_LENGTH);
}

function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
    }
}

export default function Composer({
    id,
    label,
    placeholder,
    onSend,
    onDraftChange,
    onArrowUpWhenEmpty,
    above,
    autoFocus,
    ref,
}: Props) {
    const field = useRef<HTMLTextAreaElement>(null);
    const [length, setLength] = useState(0);
    const [rejection, setRejection] = useState<string>();

    useImperativeHandle(
        ref,
        () => ({
            // A rejected Mensaje would fail again unchanged, so its text goes back to be corrected.
            restore: (body, error) => {
                if (field.current) {
                    const draft = field.current.value;
                    field.current.value = draft.trim() === '' ? body : `${body}\n${draft}`;
                    setLength(fitToLimit(field.current));
                }
                setRejection(error);
            },
        }),
        [],
    );

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const body = field.current?.value ?? '';
        if (body.trim() === '') {
            return;
        }
        setRejection(undefined);
        onSend(body);
        if (field.current) {
            field.current.value = '';
        }
        setLength(0);
    };

    return (
        <form onSubmit={submit} className="flex flex-col gap-1">
            {above}
            <label htmlFor={id} className="sr-only">
                {label}
            </label>
            <textarea
                ref={field}
                id={id}
                name="body"
                rows={2}
                required
                autoFocus={autoFocus}
                onKeyDown={(event) => {
                    if (event.key === 'ArrowUp' && event.currentTarget.value === '' && onArrowUpWhenEmpty) {
                        event.preventDefault();
                        onArrowUpWhenEmpty();
                        return;
                    }
                    sendOnEnter(event);
                }}
                onChange={(event) => {
                    setLength(fitToLimit(event.currentTarget));
                    onDraftChange?.(event.currentTarget.value);
                }}
                placeholder={placeholder}
                className="w-full resize-none rounded-md border border-zinc-300 px-3 py-2 text-sm"
            />
            {length > 0 && (
                <p className="text-right text-xs text-zinc-500">
                    {length} / {MAX_MESSAGE_LENGTH}
                </p>
            )}
            {rejection && <p className="text-sm text-red-600">{rejection}</p>}
        </form>
    );
}

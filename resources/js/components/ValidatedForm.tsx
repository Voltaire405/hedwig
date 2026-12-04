import type { FormComponentRef } from '@inertiajs/core';
import { Form } from '@inertiajs/react';
import { useRef, type ComponentProps } from 'react';

type Props = Omit<
    ComponentProps<typeof Form<Record<string, any>>>,
    'ref' | 'noValidate' | 'onSubmitCapture' | 'onError' | 'onChange'
> & {
    confirmationMismatchNotice?: string;
};

export default function ValidatedForm({ confirmationMismatchNotice, ...props }: Props) {
    const submittedForm = useRef<HTMLFormElement>(null);
    const inertiaForm = useRef<FormComponentRef>(null);

    function clearNoticesAbout(field: string) {
        const editsConfirmation = field === 'password_confirmation';
        const mismatched = editsConfirmation && inertiaForm.current?.errors.password === confirmationMismatchNotice;

        inertiaForm.current?.clearErrors(...(mismatched ? [field, 'password'] : [field]));
    }

    return (
        <Form
            {...props}
            ref={inertiaForm}
            // The server is the only source of rules: the browser neither validates nor words any notice.
            noValidate
            onSubmitCapture={(event) => (submittedForm.current = event.currentTarget)}
            onError={(errors) => focusFirstRejectedField(submittedForm.current, errors)}
            onChange={({ target }) => target instanceof HTMLInputElement && clearNoticesAbout(target.name)}
        />
    );
}

function focusFirstRejectedField(form: HTMLFormElement | null, errors: Record<string, string>) {
    const fields = Array.from(form?.elements ?? []);

    fields
        .find((field): field is HTMLInputElement => field instanceof HTMLInputElement && field.name in errors)
        ?.focus();
}

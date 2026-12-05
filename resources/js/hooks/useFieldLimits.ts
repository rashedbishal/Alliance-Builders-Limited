import { usePage } from '@inertiajs/react';

/**
 * Max lengths of the free-text form fields, shared by the server as the
 * `fieldLimits` prop (defined in App\Services\FieldLimits, which the
 * controllers also validate with), e.g. `limits['property.name'] === 80`.
 */
export function useFieldLimits(): Record<string, number> {
    return (
        (usePage().props as { fieldLimits?: Record<string, number> })
            .fieldLimits ?? {}
    );
}

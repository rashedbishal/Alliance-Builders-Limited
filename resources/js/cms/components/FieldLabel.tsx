import type { ReactNode } from 'react';

/** "(12/80)" counter: muted, amber from 90% of the limit, red at the limit. */
export function CharCount({
    value,
    max,
}: {
    value: string | null | undefined;
    max: number;
}) {
    const length = (value ?? '').length;
    const tone = length >= max ? ' full' : length >= max * 0.9 ? ' near' : '';

    return (
        <span className={`char-count${tone}`} aria-live="polite">
            ({length}/{max})
        </span>
    );
}

/**
 * A form label with the field's character counter at the right end of the row.
 * The row wraps, so in narrow columns the counter drops below the label instead
 * of squashing it.
 */
export function FieldLabel({
    children,
    value,
    max,
    htmlFor,
}: {
    children: ReactNode;
    value: string | null | undefined;
    max: number;
    htmlFor?: string;
}) {
    return (
        <div className="field-label-row">
            <label htmlFor={htmlFor}>{children}</label>
            <CharCount value={value} max={max} />
        </div>
    );
}

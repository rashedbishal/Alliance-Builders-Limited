/**
 * "12/100" character counter for public-site form fields (same look as the
 * Career form's): muted, brighter from 90% of the limit. Sits at the right end
 * of the row under a field, next to its error message.
 */
export default function CharCounter({
    value,
    max,
}: {
    value: string | null | undefined;
    max: number;
}) {
    const length = (value ?? '').length;

    return (
        <span
            className={
                length >= max * 0.9
                    ? 'ml-auto shrink-0 text-xs text-white/60 tabular-nums'
                    : 'ml-auto shrink-0 text-xs text-white/30 tabular-nums'
            }
        >
            {length}/{max}
        </span>
    );
}

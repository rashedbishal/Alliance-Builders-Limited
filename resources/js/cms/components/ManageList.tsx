import { Link, router } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { route } from 'ziggy-js';

/** A Laravel LengthAwarePaginator as serialised to Inertia props. */
export interface Paginated<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
}

type QueryValue = string | number | null | undefined;
type Query = Record<string, QueryValue>;

/** Drops empty values so the URL only carries the filters actually in use. */
const cleanQuery = (query: Query) =>
    Object.fromEntries(
        Object.entries(query).filter(
            ([, v]) => v !== null && v !== undefined && v !== '',
        ),
    ) as Record<string, string | number>;

/**
 * URL-driven state for a CMS Manage page: search/filters, page and the item
 * whose edit form is open (`?edit=ID`) all live in the query string, so a
 * refresh or the browser's Back button returns to the same view.
 */
export function useManageQuery(routeName: string, query: Query) {
    const visit = (next: Query, options: { scrollTop?: boolean } = {}) =>
        router.get(route(routeName), cleanQuery(next), {
            preserveState: true,
            preserveScroll: !options.scrollTop,
        });

    return {
        /** Changes filters (e.g. search, type), back to page 1, closing any open form. */
        filter: (changes: Query) =>
            visit({ ...query, ...changes, page: undefined, edit: undefined }),
        goToPage: (page: number) =>
            visit({ ...query, page, edit: undefined }, { scrollTop: true }),
        openEdit: (id: number) =>
            visit({ ...query, edit: id }, { scrollTop: true }),
        closeEdit: () =>
            visit({ ...query, edit: undefined }, { scrollTop: true }),
    };
}

/** Page heading with the total count and a "+ Add …" shortcut. */
export function ManageHeader({
    title,
    description,
    addRoute,
    addLabel,
}: {
    title: string;
    description: string;
    addRoute: string;
    addLabel: string;
}) {
    return (
        <div className="page-header manage-header">
            <div>
                <h2>{title}</h2>
                <p>{description}</p>
                <div className="gold-line" />
            </div>
            <Link href={route(addRoute)} className="btn-primary manage-add-btn">
                + {addLabel}
            </Link>
        </div>
    );
}

/** Search box (debounced) plus optional extra filters, with the result count. */
export function ManageToolbar({
    search,
    onSearch,
    placeholder,
    total,
    noun,
    children,
}: {
    search: string;
    onSearch: (value: string) => void;
    placeholder: string;
    total: number;
    noun: [string, string];
    children?: ReactNode;
}) {
    const [value, setValue] = useState(search);
    const firstRun = useRef(true);

    // Keep the box in sync when the URL changes from elsewhere (e.g. "Clear search").
    useEffect(() => setValue(search), [search]);

    useEffect(() => {
        if (firstRun.current) {
            firstRun.current = false;
            return;
        }
        if (value.trim() === search) return;
        const t = setTimeout(() => onSearch(value.trim()), 350);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value]);

    return (
        <div className="manage-toolbar">
            <div className="manage-search">
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    aria-hidden
                >
                    <circle cx="11" cy="11" r="8" />
                    <path d="M21 21l-4.35-4.35" />
                </svg>
                <input
                    type="text"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder={placeholder}
                    aria-label={placeholder}
                />
                {value && (
                    <button
                        type="button"
                        className="manage-search-clear"
                        onClick={() => {
                            setValue('');
                            onSearch('');
                        }}
                        aria-label="Clear search"
                    >
                        ✕
                    </button>
                )}
            </div>
            {children}
            <span className="badge manage-count">
                {total} {total === 1 ? noun[0] : noun[1]}
            </span>
        </div>
    );
}

export interface ManageColumn<T> {
    label: string;
    render: (row: T) => ReactNode;
    width?: number | string;
    align?: 'left' | 'right' | 'center';
}

/** The list table; renders an empty state (with "Clear search") when there are no rows. */
export function ManageTable<T extends { id: number }>({
    columns,
    rows,
    emptyMessage,
    isFiltered,
    onClearFilters,
}: {
    columns: ManageColumn<T>[];
    rows: T[];
    emptyMessage: string;
    isFiltered: boolean;
    onClearFilters: () => void;
}) {
    return (
        <div className="manage-table-wrap">
            <table className="manage-table">
                <thead>
                    <tr>
                        {columns.map((col, i) => (
                            <th
                                key={i}
                                style={{
                                    width: col.width,
                                    textAlign: col.align ?? 'left',
                                }}
                            >
                                {col.label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.length === 0 ? (
                        <tr>
                            <td
                                colSpan={columns.length}
                                className="manage-empty"
                            >
                                <div
                                    style={{
                                        fontSize: '2rem',
                                        marginBottom: 8,
                                    }}
                                >
                                    📭
                                </div>
                                {isFiltered
                                    ? 'Nothing matches your search.'
                                    : emptyMessage}
                                {isFiltered && (
                                    <div style={{ marginTop: 14 }}>
                                        <button
                                            type="button"
                                            className="btn-secondary"
                                            onClick={onClearFilters}
                                            style={{
                                                padding: '7px 16px',
                                                fontSize: '0.78rem',
                                            }}
                                        >
                                            Clear search
                                        </button>
                                    </div>
                                )}
                            </td>
                        </tr>
                    ) : (
                        rows.map((row) => (
                            <tr key={row.id}>
                                {columns.map((col, i) => (
                                    <td
                                        key={i}
                                        style={{
                                            textAlign: col.align ?? 'left',
                                        }}
                                    >
                                        {col.render(row)}
                                    </td>
                                ))}
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
    );
}

/** Edit + Delete buttons for a row. */
export function RowActions({
    onEdit,
    onDelete,
}: {
    onEdit: () => void;
    onDelete: () => void;
}) {
    return (
        <div className="manage-actions">
            <button
                type="button"
                className="btn-secondary manage-action-btn"
                onClick={onEdit}
            >
                ✏️ Edit
            </button>
            <button
                type="button"
                className="btn-danger manage-action-btn"
                onClick={onDelete}
            >
                🗑️ Delete
            </button>
        </div>
    );
}

/** Pages with gaps: 1 … 4 5 [6] 7 8 … 20 */
const pageNumbers = (current: number, last: number): (number | '…')[] => {
    const pages = new Set<number>([1, last]);
    for (let p = current - 2; p <= current + 2; p++) {
        if (p >= 1 && p <= last) pages.add(p);
    }
    const sorted = [...pages].sort((a, b) => a - b);
    const out: (number | '…')[] = [];
    sorted.forEach((p, i) => {
        if (i > 0 && p - sorted[i - 1] > 1) out.push('…');
        out.push(p);
    });
    return out;
};

/** "Showing 11–20 of 34" plus Prev / page numbers / Next. */
export function ManagePagination<T>({
    paginator,
    onPage,
}: {
    paginator: Paginated<T>;
    onPage: (page: number) => void;
}) {
    const {
        current_page: current,
        last_page: last,
        from,
        to,
        total,
    } = paginator;
    if (total === 0) return null;

    return (
        <div className="manage-pagination">
            <span className="manage-pagination-info">
                Showing {from}–{to} of {total}
            </span>
            {last > 1 && (
                <div className="manage-pagination-pages">
                    <button
                        type="button"
                        disabled={current <= 1}
                        onClick={() => onPage(current - 1)}
                    >
                        ‹ Prev
                    </button>
                    {pageNumbers(current, last).map((p, i) =>
                        p === '…' ? (
                            <span key={`gap-${i}`} className="manage-page-gap">
                                …
                            </span>
                        ) : (
                            <button
                                key={p}
                                type="button"
                                className={p === current ? 'active' : ''}
                                aria-current={
                                    p === current ? 'page' : undefined
                                }
                                onClick={() => p !== current && onPage(p)}
                            >
                                {p}
                            </button>
                        ),
                    )}
                    <button
                        type="button"
                        disabled={current >= last}
                        onClick={() => onPage(current + 1)}
                    >
                        Next ›
                    </button>
                </div>
            )}
        </div>
    );
}

/** Back link shown above an open edit form. */
export function BackToList({ onClick }: { onClick: () => void }) {
    return (
        <button
            type="button"
            className="btn-secondary manage-back-btn"
            onClick={onClick}
        >
            ← Back to list
        </button>
    );
}

/** Shown when `?edit=ID` points at an item that no longer exists. */
export function EditItemMissing({
    noun,
    onBack,
}: {
    noun: string;
    onBack: () => void;
}) {
    return (
        <div
            className="section-card"
            style={{ textAlign: 'center', padding: '40px 20px' }}
        >
            <div style={{ fontSize: '2rem', marginBottom: 8 }}>🔍</div>
            <p
                style={{
                    fontSize: '0.88rem',
                    color: 'var(--muted)',
                    marginBottom: 18,
                }}
            >
                This {noun} could not be found. It may have been deleted.
            </p>
            <BackToList onClick={onBack} />
        </div>
    );
}

/** Styled delete confirmation (replaces the browser's confirm dialog). */
export function ConfirmDeleteModal({
    open,
    title,
    itemName,
    details,
    warning,
    confirmLabel,
    processing,
    onCancel,
    onConfirm,
}: {
    open: boolean;
    title: string;
    itemName: string;
    details?: ReactNode;
    warning: string;
    confirmLabel: string;
    processing: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}) {
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !processing) onCancel();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, processing, onCancel]);

    if (!open) return null;

    return (
        <div
            className="cms-modal-backdrop"
            onClick={() => !processing && onCancel()}
        >
            <div
                className="cms-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="cms-modal-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div
                    id="cms-modal-title"
                    className="section-title"
                    style={{
                        color: '#FF8080',
                        borderBottomColor: 'rgba(255,80,80,0.2)',
                    }}
                >
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                    >
                        <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                        <path d="M10 11v6M14 11v6" />
                    </svg>
                    {title}
                </div>

                <div
                    style={{
                        background: 'rgba(255,80,80,0.06)',
                        border: '1px solid rgba(255,80,80,0.2)',
                        borderRadius: 10,
                        padding: '16px 20px',
                        marginBottom: 20,
                    }}
                >
                    <p
                        style={{
                            fontSize: '0.83rem',
                            color: 'var(--text)',
                            marginBottom: 6,
                        }}
                    >
                        You are about to delete:
                    </p>
                    <p
                        style={{
                            fontSize: '1rem',
                            color: '#FF8080',
                            fontWeight: 600,
                            fontFamily: 'Playfair Display, serif',
                            wordBreak: 'break-word',
                        }}
                    >
                        {itemName}
                    </p>
                    {details}
                    <p
                        style={{
                            fontSize: '0.78rem',
                            color: 'var(--muted)',
                            marginTop: 8,
                        }}
                    >
                        ⚠️ {warning}
                    </p>
                </div>

                <div
                    style={{
                        display: 'flex',
                        gap: 12,
                        justifyContent: 'flex-end',
                    }}
                >
                    <button
                        type="button"
                        className="btn-secondary"
                        onClick={onCancel}
                        disabled={processing}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="btn-danger"
                        onClick={onConfirm}
                        disabled={processing}
                        style={{ padding: '10px 24px', fontSize: '0.83rem' }}
                        autoFocus
                    >
                        {processing ? 'Deleting...' : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

/**
 * Delete flow for a Manage list: which row is pending confirmation, and the
 * POST to the existing destroy route (which redirects back to the list).
 */
export function useDeleteConfirm<T>(
    destroyRoute: string,
    payload: (item: T) => Record<string, string | number>,
) {
    const [target, setTarget] = useState<T | null>(null);
    const [processing, setProcessing] = useState(false);

    return {
        target,
        processing,
        ask: (item: T) => setTarget(item),
        cancel: () => setTarget(null),
        confirm: () => {
            if (!target) return;
            setProcessing(true);
            router.post(route(destroyRoute), payload(target), {
                preserveScroll: true,
                onSuccess: () => setTarget(null),
                onFinish: () => setProcessing(false),
            });
        },
    };
}

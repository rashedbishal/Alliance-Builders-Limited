import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';

interface FeedbackItem {
    id: number;
    name: string;
    email: string;
    phone: string;
    message: string;
    created_at: string;
}

interface FeedbackDetailModalProps {
    /** Submissions on the current table page. */
    items: FeedbackItem[];
    /** Index of the open submission in `items`, or null when closed. */
    index: number | null;
    /** Serial number of items[0], to match the table's "#" column. */
    serialStart: number;
    onIndexChange: (index: number) => void;
    onClose: () => void;
}

const initials = (name: string) =>
    name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('') || '?';

/**
 * Full details of one contact-form submission, in the CMS's dark/gold style.
 * Arrow keys (or the footer buttons) step through the submissions on the current page.
 */
export default function FeedbackDetailModal({
    items,
    index,
    serialStart,
    onIndexChange,
    onClose,
}: FeedbackDetailModalProps) {
    const item = index !== null ? items[index] : undefined;
    const [copied, setCopied] = useState<string | null>(null);

    const hasPrev = index !== null && index > 0;
    const hasNext = index !== null && index < items.length - 1;

    useEffect(() => {
        if (index === null) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft' && hasPrev) onIndexChange(index - 1);
            if (e.key === 'ArrowRight' && hasNext) onIndexChange(index + 1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [index, hasPrev, hasNext, onIndexChange]);

    const copy = async (label: string, text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(label);
            setTimeout(() => setCopied((current) => (current === label ? null : current)), 1500);
        } catch {
            // Clipboard unavailable (e.g. insecure context): nothing to do.
        }
    };

    const submitted = item ? new Date(item.created_at) : null;

    return (
        <Dialog.Root open={item !== undefined} onOpenChange={(open) => !open && onClose()}>
            <Dialog.Portal>
                <Dialog.Overlay className="fb-modal-overlay" />
                <Dialog.Content className="fb-modal" aria-describedby={undefined}>
                    {item && submitted && (
                        <>
                            {/* Header */}
                            <div className="fb-modal-header">
                                <div className="fb-avatar" aria-hidden>
                                    {initials(item.name)}
                                </div>
                                <div style={{ minWidth: 0, flex: 1 }}>
                                    <Dialog.Title className="fb-modal-title">{item.name}</Dialog.Title>
                                    <p className="fb-modal-sub">
                                        Submitted{' '}
                                        {submitted.toLocaleDateString('en-GB', {
                                            day: '2-digit',
                                            month: 'short',
                                            year: 'numeric',
                                        })}{' '}
                                        at{' '}
                                        {submitted.toLocaleTimeString('en-GB', {
                                            hour: '2-digit',
                                            minute: '2-digit',
                                        })}
                                    </p>
                                </div>
                                <span className="badge" style={{ alignSelf: 'flex-start' }}>
                                    #{serialStart + (index ?? 0)}
                                </span>
                                <Dialog.Close className="fb-icon-btn" aria-label="Close">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <line x1="18" y1="6" x2="6" y2="18" />
                                        <line x1="6" y1="6" x2="18" y2="18" />
                                    </svg>
                                </Dialog.Close>
                            </div>

                            {/* Contact details */}
                            <div className="fb-contact-grid">
                                {[
                                    { label: 'Email', value: item.email, href: `mailto:${item.email}` },
                                    { label: 'Phone', value: item.phone, href: `tel:${item.phone}` },
                                ].map((field) => (
                                    <div key={field.label} className="fb-contact">
                                        <span className="fb-label">{field.label}</span>
                                        <div className="fb-contact-row">
                                            {field.value ? (
                                                <a href={field.href} className="fb-contact-value">
                                                    {field.value}
                                                </a>
                                            ) : (
                                                <span className="fb-contact-value muted">Not provided</span>
                                            )}
                                            {field.value && (
                                                <button
                                                    type="button"
                                                    className="fb-copy"
                                                    onClick={() => copy(field.label, field.value)}
                                                    aria-label={`Copy ${field.label.toLowerCase()}`}
                                                >
                                                    {copied === field.label ? 'Copied' : 'Copy'}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Message */}
                            <div>
                                <span className="fb-label">Message</span>
                                <div className="fb-message">{item.message || '—'}</div>
                            </div>

                            {/* Footer */}
                            <div className="fb-modal-footer">
                                <div style={{ display: 'flex', gap: 6 }}>
                                    <button
                                        type="button"
                                        className="fb-icon-btn"
                                        disabled={!hasPrev}
                                        onClick={() => index !== null && onIndexChange(index - 1)}
                                        aria-label="Previous submission"
                                        title="Previous (←)"
                                    >
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <polyline points="15 18 9 12 15 6" />
                                        </svg>
                                    </button>
                                    <button
                                        type="button"
                                        className="fb-icon-btn"
                                        disabled={!hasNext}
                                        onClick={() => index !== null && onIndexChange(index + 1)}
                                        aria-label="Next submission"
                                        title="Next (→)"
                                    >
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <polyline points="9 18 15 12 9 6" />
                                        </svg>
                                    </button>
                                </div>
                                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                    <Dialog.Close className="btn-secondary">Close</Dialog.Close>
                                    {item.email && (
                                        <a
                                            href={`mailto:${item.email}?subject=${encodeURIComponent('Re: Your message to Alliance Builders Ltd.')}`}
                                            className="btn-primary"
                                            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                                        >
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                                                <polyline points="22,6 12,13 2,6" />
                                            </svg>
                                            Reply by Email
                                        </a>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </Dialog.Content>
            </Dialog.Portal>

            <style>{`
                .fb-modal-overlay {
                    position: fixed; inset: 0; z-index: 150; background: rgba(4,6,10,0.72);
                    backdrop-filter: blur(3px); animation: fb-fade 0.2s ease;
                }
                .fb-modal {
                    position: fixed; z-index: 151; top: 50%; left: 50%; transform: translate(-50%, -50%);
                    width: min(620px, calc(100vw - 32px)); max-height: calc(100vh - 48px); overflow-y: auto;
                    background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
                    padding: 24px; display: flex; flex-direction: column; gap: 20px;
                    box-shadow: 0 30px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(201,168,76,0.05);
                    color: var(--text); font-family: 'DM Sans', sans-serif; outline: none;
                    animation: fb-pop 0.25s cubic-bezier(0.16, 1, 0.3, 1);
                }
                @keyframes fb-fade { from { opacity: 0; } to { opacity: 1; } }
                @keyframes fb-pop {
                    from { opacity: 0; transform: translate(-50%, calc(-50% + 10px)) scale(0.97); }
                    to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
                }
                .fb-modal-header {
                    display: flex; align-items: center; gap: 14px; padding-bottom: 16px;
                    border-bottom: 1px solid var(--border);
                }
                .fb-avatar {
                    width: 46px; height: 46px; border-radius: 50%; flex-shrink: 0;
                    display: flex; align-items: center; justify-content: center;
                    background: linear-gradient(135deg, var(--gold), #A8782A); color: #0F1117;
                    font-weight: 700; font-size: 0.95rem; letter-spacing: 0.03em;
                }
                .fb-modal-title {
                    font-size: 1.1rem; font-weight: 600; color: var(--text); margin: 0;
                    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
                }
                .fb-modal-sub { font-size: 0.75rem; color: var(--muted); margin-top: 3px; }
                .fb-label {
                    display: block; font-size: 0.7rem; font-weight: 600; letter-spacing: 0.08em;
                    text-transform: uppercase; color: var(--gold); margin-bottom: 8px;
                }
                .fb-contact-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
                @media (max-width: 560px) { .fb-contact-grid { grid-template-columns: 1fr; } }
                .fb-contact {
                    background: var(--darker); border: 1px solid rgba(201,168,76,0.12);
                    border-radius: 10px; padding: 12px 14px; min-width: 0;
                }
                .fb-contact .fb-label { margin-bottom: 4px; }
                .fb-contact-row { display: flex; align-items: center; gap: 8px; }
                .fb-contact-value {
                    flex: 1; min-width: 0; color: var(--text); font-size: 0.85rem; text-decoration: none;
                    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
                }
                a.fb-contact-value:hover { color: var(--gold-light); text-decoration: underline; }
                .fb-contact-value.muted { color: var(--muted); }
                .fb-copy {
                    flex-shrink: 0; background: var(--surface2); border: 1px solid var(--border); border-radius: 6px;
                    color: var(--muted); font-size: 0.68rem; font-weight: 600; padding: 3px 8px; cursor: pointer;
                    font-family: 'DM Sans', sans-serif; transition: all 0.2s;
                }
                .fb-copy:hover { color: var(--gold); border-color: rgba(201,168,76,0.45); }
                .fb-message {
                    background: var(--darker); border: 1px solid rgba(201,168,76,0.12); border-radius: 10px;
                    padding: 14px 16px; font-size: 0.86rem; line-height: 1.65; color: var(--text);
                    white-space: pre-wrap; overflow-wrap: anywhere; max-height: 320px; overflow-y: auto;
                }
                .fb-modal-footer {
                    display: flex; align-items: center; justify-content: space-between; gap: 12px;
                    padding-top: 16px; border-top: 1px solid var(--border); flex-wrap: wrap;
                }
                .fb-icon-btn {
                    width: 34px; height: 34px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center;
                    background: var(--surface2); border: 1px solid var(--border); border-radius: 8px;
                    color: var(--muted); cursor: pointer; transition: all 0.2s;
                }
                .fb-icon-btn svg { width: 16px; height: 16px; }
                .fb-icon-btn:hover:not(:disabled) { color: var(--gold); border-color: var(--gold); }
                .fb-icon-btn:disabled { opacity: 0.3; cursor: default; }
                .fb-icon-btn:focus-visible, .fb-copy:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
            `}</style>
        </Dialog.Root>
    );
}

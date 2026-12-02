import * as Popover from '@radix-ui/react-popover';
import { format, isValid, parseISO } from 'date-fns';
import { useState } from 'react';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/style.css';

interface DatePickerFieldProps {
    label: string;
    /** Selected date as `yyyy-MM-dd`, or '' for none. */
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    /** Earliest / latest selectable date (`yyyy-MM-dd`). */
    min?: string;
    max?: string;
}

const toDate = (value?: string) => {
    if (!value) return undefined;
    const date = parseISO(value);
    return isValid(date) ? date : undefined;
};

/**
 * CMS date field: looks like the other CMS inputs, opens a calendar (react-day-picker)
 * in a popover. Month/year dropdowns make jumping to older submissions quick.
 */
export default function DatePickerField({
    label,
    value,
    onChange,
    placeholder = 'Select a date',
    min,
    max,
}: DatePickerFieldProps) {
    const [open, setOpen] = useState(false);
    const selected = toDate(value);
    const minDate = toDate(min);
    const maxDate = toDate(max);

    const disabled = [
        ...(minDate ? [{ before: minDate }] : []),
        ...(maxDate ? [{ after: maxDate }] : []),
    ];

    return (
        <div className="form-group cms-date-field">
            <label>{label}</label>
            <Popover.Root open={open} onOpenChange={setOpen}>
                <Popover.Trigger asChild>
                    <button
                        type="button"
                        className={open ? 'cms-date-trigger is-open' : 'cms-date-trigger'}
                        aria-label={`${label}: ${selected ? format(selected, 'd MMMM yyyy') : 'not set'}`}
                    >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                            <rect x="3" y="4" width="18" height="18" rx="2" />
                            <line x1="16" y1="2" x2="16" y2="6" />
                            <line x1="8" y1="2" x2="8" y2="6" />
                            <line x1="3" y1="10" x2="21" y2="10" />
                        </svg>
                        <span className={selected ? 'cms-date-value' : 'cms-date-placeholder'}>
                            {selected ? format(selected, 'dd MMM yyyy') : placeholder}
                        </span>
                        {selected && (
                            <span
                                role="button"
                                tabIndex={0}
                                aria-label={`Clear ${label}`}
                                className="cms-date-clear"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onChange('');
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        onChange('');
                                    }
                                }}
                            >
                                ×
                            </span>
                        )}
                    </button>
                </Popover.Trigger>

                <Popover.Portal>
                    <Popover.Content className="cms-date-popover" sideOffset={8} align="start" collisionPadding={12}>
                        <DayPicker
                            mode="single"
                            selected={selected}
                            defaultMonth={selected ?? maxDate}
                            onSelect={(date) => {
                                onChange(date ? format(date, 'yyyy-MM-dd') : '');
                                setOpen(false);
                            }}
                            disabled={disabled}
                            captionLayout="dropdown"
                            startMonth={new Date(2020, 0)}
                            endMonth={maxDate ?? new Date()}
                            showOutsideDays
                        />
                        <div className="cms-date-footer">
                            <button
                                type="button"
                                className="cms-date-link"
                                onClick={() => {
                                    onChange(format(new Date(), 'yyyy-MM-dd'));
                                    setOpen(false);
                                }}
                                disabled={
                                    (minDate && new Date() < minDate) || (maxDate && new Date() > maxDate) || false
                                }
                            >
                                Today
                            </button>
                            {selected && (
                                <button
                                    type="button"
                                    className="cms-date-link muted"
                                    onClick={() => {
                                        onChange('');
                                        setOpen(false);
                                    }}
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </Popover.Content>
                </Popover.Portal>
            </Popover.Root>

            <style>{`
                .cms-date-trigger {
                    width: 100%; display: flex; align-items: center; gap: 10px;
                    background: var(--darker); border: 1px solid rgba(201,168,76,0.2);
                    border-radius: 8px; padding: 10px 14px; color: var(--text);
                    font-size: 0.83rem; font-family: 'DM Sans', sans-serif; text-align: left;
                    cursor: pointer; transition: border-color 0.2s, box-shadow 0.2s; outline: none;
                }
                .cms-date-trigger:hover { border-color: rgba(201,168,76,0.45); }
                .cms-date-trigger:focus-visible, .cms-date-trigger.is-open {
                    border-color: var(--gold); box-shadow: 0 0 0 3px rgba(201,168,76,0.1);
                }
                .cms-date-trigger svg { width: 16px; height: 16px; color: var(--gold); flex-shrink: 0; }
                .cms-date-value { flex: 1; }
                .cms-date-placeholder { flex: 1; color: var(--muted); }
                .cms-date-clear {
                    display: inline-flex; align-items: center; justify-content: center;
                    width: 20px; height: 20px; border-radius: 50%; font-size: 1rem; line-height: 1;
                    color: var(--muted); transition: all 0.2s;
                }
                .cms-date-clear:hover, .cms-date-clear:focus-visible { background: rgba(201,168,76,0.15); color: var(--gold); outline: none; }

                .cms-date-popover {
                    z-index: 200; background: var(--surface); border: 1px solid var(--border);
                    border-radius: 14px; padding: 14px; color: var(--text);
                    box-shadow: 0 20px 50px rgba(0,0,0,0.55); font-family: 'DM Sans', sans-serif;
                    transform-origin: var(--radix-popover-content-transform-origin);
                    animation: cms-date-in 0.18s cubic-bezier(0.16, 1, 0.3, 1);
                }
                @keyframes cms-date-in { from { opacity: 0; transform: translateY(-4px) scale(0.97); } to { opacity: 1; transform: none; } }

                .cms-date-popover .rdp-root {
                    --rdp-accent-color: var(--gold);
                    --rdp-accent-background-color: rgba(201,168,76,0.15);
                    --rdp-day-height: 36px; --rdp-day-width: 36px;
                    --rdp-day_button-height: 34px; --rdp-day_button-width: 34px;
                    --rdp-day_button-border-radius: 8px;
                    --rdp-selected-border: 1px solid var(--gold);
                    --rdp-today-color: var(--gold-light);
                    --rdp-disabled-opacity: 0.25;
                    --rdp-outside-opacity: 0.35;
                    font-size: 0.8rem;
                }
                .cms-date-popover .rdp-month_caption { display: flex; align-items: center; height: 36px; margin-bottom: 6px; }
                .cms-date-popover .rdp-dropdowns { display: flex; gap: 6px; }
                .cms-date-popover .rdp-dropdown_root { position: relative; display: inline-flex; align-items: center; }
                .cms-date-popover .rdp-dropdown {
                    position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; padding: 0; border: 0;
                }
                .cms-date-popover .rdp-caption_label {
                    display: inline-flex; align-items: center; gap: 4px; padding: 5px 10px; border-radius: 7px;
                    background: var(--surface2); border: 1px solid var(--border);
                    color: var(--text); font-weight: 600; font-size: 0.8rem;
                }
                .cms-date-popover .rdp-caption_label svg { width: 12px; height: 12px; fill: var(--gold); }
                .cms-date-popover .rdp-dropdown_root:hover .rdp-caption_label { border-color: rgba(201,168,76,0.45); }
                .cms-date-popover .rdp-dropdown_root:focus-within .rdp-caption_label { border-color: var(--gold); }
                .cms-date-popover .rdp-nav { position: absolute; top: 3px; right: 0; display: flex; gap: 4px; }
                .cms-date-popover .rdp-button_previous, .cms-date-popover .rdp-button_next {
                    width: 30px; height: 30px; display: inline-flex; align-items: center; justify-content: center;
                    border-radius: 7px; background: var(--surface2); border: 1px solid var(--border); cursor: pointer;
                }
                .cms-date-popover .rdp-button_previous:hover, .cms-date-popover .rdp-button_next:hover { border-color: var(--gold); }
                .cms-date-popover .rdp-button_previous:disabled, .cms-date-popover .rdp-button_next:disabled { opacity: 0.3; cursor: default; }
                .cms-date-popover .rdp-chevron { width: 13px; height: 13px; fill: var(--gold); }
                .cms-date-popover .rdp-weekday {
                    color: var(--muted); font-size: 0.68rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em;
                }
                .cms-date-popover .rdp-day_button { color: var(--text); transition: background 0.15s, color 0.15s; }
                .cms-date-popover .rdp-day:not(.rdp-disabled):not(.rdp-selected) .rdp-day_button:hover { background: var(--surface2); }
                .cms-date-popover .rdp-selected .rdp-day_button {
                    background: linear-gradient(135deg, var(--gold), #A8782A); color: #0F1117; font-weight: 700; border: none;
                }
                .cms-date-popover .rdp-today:not(.rdp-selected) .rdp-day_button { font-weight: 700; }

                .cms-date-footer {
                    display: flex; justify-content: space-between; margin-top: 8px; padding-top: 10px;
                    border-top: 1px solid var(--border);
                }
                .cms-date-link {
                    background: none; border: none; color: var(--gold); font-size: 0.78rem; font-weight: 600;
                    cursor: pointer; padding: 4px 6px; border-radius: 6px; font-family: 'DM Sans', sans-serif;
                }
                .cms-date-link:hover:not(:disabled) { background: rgba(201,168,76,0.1); }
                .cms-date-link:disabled { opacity: 0.3; cursor: default; }
                .cms-date-link.muted { color: var(--muted); }
            `}</style>
        </div>
    );
}

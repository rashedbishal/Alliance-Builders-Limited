import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { route } from 'ziggy-js';
import { FieldLabel } from '@/cms/components/FieldLabel';
import {
    IMAGE_SPECS,
    ImageSizeWarning,
    recommendedText,
    useImageSizeCheck,
} from '@/cms/components/ImageSizeWarning';
import CMSLayout from '@/cms/layouts/CMSLayout';
import { useFieldLimits } from '@/hooks/useFieldLimits';
import type {
    AboutPageContent,
    CompanyStats,
    HomeAboutContent,
    SeoContent,
    SeoPageText,
} from '@/types/PageContent';
import {
    DEFAULT_HOME_HERO_HEADLINE,
    DEFAULT_MD_MESSAGE,
    DEFAULT_SEARCH_STATS,
} from '@/types/PageContent';

interface Props {
    sections: {
        about_page: AboutPageContent;
        home_about: HomeAboutContent;
        company_stats: CompanyStats;
        seo: SeoContent;
    };
    seoPages: Record<string, SeoPageText & { label: string }>;
    seoLimits: { title: number; description: number };
}

type Path = (string | number)[];

const errorStyle: React.CSSProperties = {
    marginTop: 4,
    display: 'block',
    color: '#FF8080',
    fontSize: '0.78rem',
};

const hintStyle: React.CSSProperties = {
    marginTop: 6,
    fontSize: '0.72rem',
    color: 'var(--muted)',
};

/** Returns a copy of `obj` with the value at `path` replaced. */
function setIn<T>(obj: T, path: Path, value: unknown): T {
    const copy = structuredClone(obj) as Record<string | number, unknown>;
    let cursor = copy;
    path.slice(0, -1).forEach((key) => {
        cursor = cursor[key] as Record<string | number, unknown>;
    });
    cursor[path[path.length - 1]] = value;

    return copy as T;
}

function FieldError({ message }: { message?: string }) {
    return message ? <span style={errorStyle}>{message}</span> : null;
}

function Field({
    label,
    value,
    onChange,
    error,
    multiline = false,
    hint,
    rows = 3,
    max,
}: {
    label: string;
    /** Character limit (from the shared fieldLimits); shown as "(x/y)". */
    max: number;
    value: string;
    onChange: (value: string) => void;
    error?: string;
    multiline?: boolean;
    hint?: string;
    rows?: number;
}) {
    return (
        <div className="form-group">
            <FieldLabel value={value} max={max}>
                {label}
            </FieldLabel>
            {multiline ? (
                <textarea
                    rows={rows}
                    maxLength={max}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                />
            ) : (
                <input
                    type="text"
                    maxLength={max}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                />
            )}
            <FieldError message={error} />
            {hint && <p style={hintStyle}>{hint}</p>}
        </div>
    );
}

function SectionCard({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <div className="section-card">
            <div className="section-title">{title}</div>
            {children}
        </div>
    );
}

function SaveButton({ processing }: { processing: boolean }) {
    return (
        <button type="submit" className="btn-primary" disabled={processing}>
            {processing ? 'Saving...' : 'Save Changes'}
        </button>
    );
}

function StatsForm({ initial }: { initial: CompanyStats }) {
    const limits = useFieldLimits();
    const { data, setData, post, processing, errors } = useForm<CompanyStats>({
        stats: initial.stats,
        search_stats: initial.search_stats ?? DEFAULT_SEARCH_STATS,
        group_stats: initial.group_stats,
    });
    const err = errors as Record<string, string>;
    const update = (path: Path, value: string) =>
        setData((prev) => setIn(prev, path, value));

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route('page-content-update', { key: 'company_stats' }), {
            preserveScroll: true,
        });
    };

    const renderList = (field: 'stats' | 'search_stats' | 'group_stats') =>
        (data[field] ?? []).map((stat, i) => (
            <div className="form-row cols-2" key={i}>
                <Field
                    label={`Stat ${i + 1}: Value`}
                    max={limits['page.stat_value']}
                    value={stat.value}
                    onChange={(v) => update([field, i, 'value'], v)}
                    error={err[`${field}.${i}.value`]}
                />
                <Field
                    label={`Stat ${i + 1}: Label`}
                    max={limits['page.stat_label']}
                    value={stat.label}
                    onChange={(v) => update([field, i, 'label'], v)}
                    error={err[`${field}.${i}.label`]}
                />
            </div>
        ));

    return (
        <form onSubmit={submit}>
            <SectionCard title="Company Stats (About page & Home About section)">
                {renderList('stats')}
            </SectionCard>
            <SectionCard title="Find Your Perfect Property Stats (Home page)">
                {renderList('search_stats')}
            </SectionCard>
            <SectionCard title="Sister Companies Stats (Home page)">
                {renderList('group_stats')}
            </SectionCard>
            <SaveButton processing={processing} />
        </form>
    );
}

type AboutForm = Omit<
    AboutPageContent,
    | 'md_image'
    | 'md_image_url'
    | 'hero_image'
    | 'hero_image_url'
    | 'story_image'
    | 'story_image_url'
> & {
    md_image_file: File | null;
    hero_image_file: File | null;
    story_image_file: File | null;
};

/** About fields whose limit isn't the default ('page.long' if multiline, else 'page.text'). */
const ABOUT_LIMITS: Partial<Record<keyof AboutForm, string>> = {
    years_value: 'page.stat_value',
    years_label: 'page.stat_label',
    md_message_heading: 'page.md_message_heading',
    md_message_signoff: 'page.md_message_signoff',
};

function AboutForm({ initial }: { initial: AboutPageContent }) {
    const limits = useFieldLimits();
    const heroCheck = useImageSizeCheck(IMAGE_SPECS.aboutHero);
    const storyCheck = useImageSizeCheck(IMAGE_SPECS.aboutStory);
    const mdCheck = useImageSizeCheck(IMAGE_SPECS.mdPhoto);
    const { data, setData, post, processing, errors } = useForm<AboutForm>({
        hero_title: initial.hero_title,
        hero_subtitle: initial.hero_subtitle,
        hero_credentials: initial.hero_credentials,
        story_heading: initial.story_heading,
        story_paragraphs: initial.story_paragraphs,
        years_value: initial.years_value,
        years_label: initial.years_label,
        values_heading: initial.values_heading,
        values_intro: initial.values_intro,
        values: initial.values,
        md_title: initial.md_title,
        md_name: initial.md_name ?? '',
        md_summary: initial.md_summary,
        md_image_file: null,
        hero_image_file: null,
        story_image_file: null,
        cta_heading: initial.cta_heading,
        cta_text: initial.cta_text,
        // Prefilled with the text the page shows today, so saving without edits changes nothing.
        md_message_heading:
            initial.md_message_heading || DEFAULT_MD_MESSAGE.heading,
        md_message_greeting:
            initial.md_message_greeting || DEFAULT_MD_MESSAGE.greeting,
        md_message_body: initial.md_message_body || DEFAULT_MD_MESSAGE.body,
        md_message_signoff:
            initial.md_message_signoff || DEFAULT_MD_MESSAGE.signoff,
    });
    const err = errors as Record<string, string>;
    const update = (path: Path, value: unknown) =>
        setData((prev) => setIn(prev, path, value));
    const text = (
        key: keyof AboutForm,
        label: string,
        multiline = false,
        hint?: string,
    ) => (
        <Field
            label={label}
            max={
                limits[
                    ABOUT_LIMITS[key] ?? (multiline ? 'page.long' : 'page.text')
                ]
            }
            value={data[key] as string}
            onChange={(v) => update([key], v)}
            error={err[key]}
            multiline={multiline}
            hint={hint}
        />
    );

    const imageChecks = {
        hero_image_file: heroCheck,
        story_image_file: storyCheck,
    };

    const imageUpload = (
        field: 'hero_image_file' | 'story_image_file',
        label: string,
        currentUrl: string | null | undefined,
        hint: string,
    ) => (
        <div className="form-group">
            <label>{label}</label>
            {currentUrl && (
                <img
                    src={currentUrl}
                    alt={`Current ${label.toLowerCase()}`}
                    style={{
                        width: 240,
                        maxWidth: '100%',
                        borderRadius: 8,
                        marginBottom: 8,
                        display: 'block',
                    }}
                />
            )}
            <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    update([field], file);
                    imageChecks[field].check(file);
                }}
            />
            <ImageSizeWarning warnings={imageChecks[field].warnings} />
            <FieldError message={err[field]} />
            <p style={hintStyle}>{hint}</p>
        </div>
    );

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route('page-content-update', { key: 'about_page' }), {
            preserveScroll: true,
            forceFormData: true,
        });
    };

    return (
        <form onSubmit={submit}>
            <SectionCard title="Hero">
                {text('hero_title', 'Headline')}
                {text('hero_subtitle', 'Sub-line', true)}
                {text(
                    'hero_credentials',
                    'Credentials',
                    false,
                    'Separate items with " · ", e.g. Since 2013 · REHAB Member. Leave empty to hide.',
                )}
                {imageUpload(
                    'hero_image_file',
                    'Background Image',
                    initial.hero_image_url,
                    `Optional. JPG, PNG or WebP, up to 4 MB. ${recommendedText(IMAGE_SPECS.aboutHero)}. If none is uploaded, the default image is used.`,
                )}
            </SectionCard>

            <SectionCard title="Our Story">
                {text('story_heading', 'Heading')}
                {data.story_paragraphs.map((paragraph, i) => (
                    <Field
                        key={i}
                        label={`Paragraph ${i + 1}`}
                        max={limits['page.long']}
                        value={paragraph}
                        onChange={(v) => update(['story_paragraphs', i], v)}
                        error={err[`story_paragraphs.${i}`]}
                        multiline
                    />
                ))}
                <div className="form-row cols-2">
                    {text('years_value', 'Badge Value (e.g. 13+)')}
                    {text('years_label', 'Badge Label')}
                </div>
                {imageUpload(
                    'story_image_file',
                    'Image',
                    initial.story_image_url,
                    `Optional. JPG, PNG or WebP, up to 4 MB. Shown beside the story text (about 500px tall). ${recommendedText(IMAGE_SPECS.aboutStory)}. If none is uploaded, the default image is used.`,
                )}
            </SectionCard>

            <SectionCard title="Management (Managing Director)">
                <div className="form-row cols-2">
                    {text('md_title', 'Designation')}
                    {text(
                        'md_name',
                        'Name',
                        false,
                        'Leave empty to show the designation only.',
                    )}
                </div>
                {text('md_summary', 'Summary', true)}
                <div className="form-group">
                    <label>Photo</label>
                    {initial.md_image_url && (
                        <img
                            src={initial.md_image_url}
                            alt="Current MD"
                            style={{
                                width: 120,
                                borderRadius: 8,
                                marginBottom: 8,
                            }}
                        />
                    )}
                    <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                            const file = e.target.files?.[0] ?? null;
                            update(['md_image_file'], file);
                            mdCheck.check(file);
                        }}
                    />
                    <ImageSizeWarning warnings={mdCheck.warnings} />
                    <FieldError message={err.md_image_file} />
                    <p style={hintStyle}>
                        Optional. JPG, PNG or WebP, up to 4 MB. Shown on the
                        About page and the MD&apos;s Message page.{' '}
                        {recommendedText(IMAGE_SPECS.mdPhoto)}. If none is
                        uploaded, the default photo is used.
                    </p>
                </div>
            </SectionCard>

            <SectionCard title="MD's Message Page">
                <p style={{ ...hintStyle, marginTop: 0, marginBottom: 12 }}>
                    The MD&apos;s name, designation and photo above are also
                    used on this page.
                </p>
                {text('md_message_heading', 'Page Heading')}
                {text('md_message_greeting', 'Greeting')}
                <Field
                    label="Message"
                    max={limits['page.md_message_body']}
                    value={data.md_message_body ?? ''}
                    onChange={(v) => update(['md_message_body'], v)}
                    error={err.md_message_body}
                    multiline
                    rows={10}
                    hint="Leave a blank line between paragraphs."
                />
                {text('md_message_signoff', 'Sign-off (e.g. Best regards,)')}
            </SectionCard>

            <SectionCard title="Our Values">
                {text('values_heading', 'Heading')}
                {text('values_intro', 'Intro', true)}
                {data.values.map((value, i) => (
                    <div className="form-row cols-2" key={i}>
                        <Field
                            label={`Value ${i + 1}: Title`}
                            max={limits['page.text']}
                            value={value.title}
                            onChange={(v) => update(['values', i, 'title'], v)}
                            error={err[`values.${i}.title`]}
                        />
                        <Field
                            label={`Value ${i + 1}: Description`}
                            max={limits['page.long']}
                            value={value.description}
                            onChange={(v) =>
                                update(['values', i, 'description'], v)
                            }
                            error={err[`values.${i}.description`]}
                        />
                    </div>
                ))}
            </SectionCard>

            <SectionCard title="Call to Action">
                {text('cta_heading', 'Heading')}
                {text('cta_text', 'Text', true)}
            </SectionCard>

            <SaveButton processing={processing} />
        </form>
    );
}

function HomeForm({ initial }: { initial: HomeAboutContent }) {
    const limits = useFieldLimits();
    const { data, setData, post, processing, errors } =
        useForm<HomeAboutContent>({
            ...initial,
            hero_headline: initial.hero_headline || DEFAULT_HOME_HERO_HEADLINE,
        });
    const err = errors as Record<string, string>;
    const update = (path: Path, value: string) =>
        setData((prev) => setIn(prev, path, value));
    const text = (
        key: keyof HomeAboutContent,
        label: string,
        multiline = false,
    ) => (
        <Field
            label={label}
            max={limits[multiline ? 'page.long' : 'page.text']}
            value={data[key] as string}
            onChange={(v) => update([key], v)}
            error={err[key]}
            multiline={multiline}
        />
    );

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route('page-content-update', { key: 'home_about' }), {
            preserveScroll: true,
        });
    };

    return (
        <form onSubmit={submit}>
            <SectionCard title="Hero">
                <Field
                    label="Headline"
                    max={limits['page.hero_headline']}
                    value={data.hero_headline ?? ''}
                    onChange={(v) => update(['hero_headline'], v)}
                    error={err.hero_headline}
                    hint="The big text over the home page images. Leave empty to use the default."
                />
            </SectionCard>

            <SectionCard title="About Section Header">
                {text('heading', 'Heading')}
                {text('intro', 'Intro', true)}
            </SectionCard>

            <SectionCard title="Service Cards">
                {data.services.map((service, i) => (
                    <div className="form-row cols-2" key={i}>
                        <Field
                            label={`Service ${i + 1}: Title`}
                            max={limits['page.text']}
                            value={service.title}
                            onChange={(v) =>
                                update(['services', i, 'title'], v)
                            }
                            error={err[`services.${i}.title`]}
                        />
                        <Field
                            label={`Service ${i + 1}: Description`}
                            max={limits['page.long']}
                            value={service.description}
                            onChange={(v) =>
                                update(['services', i, 'description'], v)
                            }
                            error={err[`services.${i}.description`]}
                        />
                    </div>
                ))}
            </SectionCard>

            <SectionCard title="Why Choose Us">
                {text('why_heading', 'Heading')}
                {text('why_text', 'Text', true)}
                {data.features.map((feature, i) => (
                    <div className="form-row cols-2" key={i}>
                        <Field
                            label={`Card ${i + 1}: Highlight (e.g. 13+ Years)`}
                            max={limits['page.feature_stat']}
                            value={feature.stat}
                            onChange={(v) => update(['features', i, 'stat'], v)}
                            error={err[`features.${i}.stat`]}
                        />
                        <Field
                            label={`Card ${i + 1}: Title`}
                            max={limits['page.text']}
                            value={feature.title}
                            onChange={(v) =>
                                update(['features', i, 'title'], v)
                            }
                            error={err[`features.${i}.title`]}
                        />
                        <Field
                            label={`Card ${i + 1}: Description`}
                            max={limits['page.long']}
                            value={feature.description}
                            onChange={(v) =>
                                update(['features', i, 'description'], v)
                            }
                            error={err[`features.${i}.description`]}
                        />
                    </div>
                ))}
            </SectionCard>

            <SectionCard title="Call to Action">
                {text('cta_heading', 'Heading')}
                {text('cta_text', 'Text', true)}
            </SectionCard>

            <SaveButton processing={processing} />
        </form>
    );
}

function SeoForm({
    initial,
    pages,
    limits,
}: {
    initial: SeoContent;
    pages: Props['seoPages'];
    limits: Props['seoLimits'];
}) {
    const { data, setData, post, processing, errors } = useForm<SeoContent>(
        Object.fromEntries(
            Object.keys(pages).map((key) => [
                key,
                {
                    title: initial[key]?.title ?? '',
                    description: initial[key]?.description ?? '',
                },
            ]),
        ),
    );
    const err = errors as Record<string, string>;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route('page-content-update', { key: 'seo' }), {
            preserveScroll: true,
        });
    };

    const input = (
        page: string,
        field: keyof SeoPageText,
        multiline: boolean,
    ) => {
        const value = data[page][field];
        const limit = limits[field];

        return (
            <div className="form-group">
                <FieldLabel value={value} max={limit}>
                    {field === 'title' ? 'Page title' : 'Meta description'}
                </FieldLabel>
                {multiline ? (
                    <textarea
                        rows={2}
                        maxLength={limit}
                        value={value}
                        placeholder={pages[page][field]}
                        onChange={(e) =>
                            setData((prev) =>
                                setIn(prev, [page, field], e.target.value),
                            )
                        }
                    />
                ) : (
                    <input
                        type="text"
                        maxLength={limit}
                        value={value}
                        placeholder={pages[page][field]}
                        onChange={(e) =>
                            setData((prev) =>
                                setIn(prev, [page, field], e.target.value),
                            )
                        }
                    />
                )}
                <FieldError message={err[`${page}.${field}`]} />
            </div>
        );
    };

    return (
        <form onSubmit={submit}>
            <p style={{ ...hintStyle, marginBottom: 16, fontSize: '0.8rem' }}>
                The title and description Google and social media show for each
                page. Leave a field blank to use the default shown in grey.
                &quot;| Alliance Builders Limited&quot; is added to every title
                automatically. Property and hotel pages use the project&apos;s
                own name and description.
            </p>
            {Object.entries(pages).map(([key, page]) => (
                <SectionCard key={key} title={page.label}>
                    {input(key, 'title', false)}
                    {input(key, 'description', true)}
                </SectionCard>
            ))}
            <SaveButton processing={processing} />
        </form>
    );
}

const TABS = [
    { key: 'about_page', label: 'About Page' },
    { key: 'home_about', label: 'Home Page' },
    { key: 'company_stats', label: 'Stats' },
    { key: 'seo', label: 'SEO' },
] as const;

export default function PageContentIndex({
    sections,
    seoPages,
    seoLimits,
}: Props) {
    const [active, setActive] =
        useState<(typeof TABS)[number]['key']>('about_page');

    return (
        <CMSLayout title="Page Content" breadcrumb="Page Content">
            <div className="page-header">
                <h2>Page Content</h2>
                <p>
                    Edit the text and stats shown on the About page and the Home
                    page, and each page&apos;s search-engine title and
                    description
                </p>
                <div className="gold-line" />
            </div>

            <div
                style={{
                    display: 'flex',
                    gap: 8,
                    flexWrap: 'wrap',
                    marginBottom: 16,
                }}
            >
                {TABS.map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        className={
                            active === tab.key ? 'btn-primary' : 'btn-secondary'
                        }
                        onClick={() => setActive(tab.key)}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {active === 'about_page' && (
                <AboutForm initial={sections.about_page} />
            )}
            {active === 'home_about' && (
                <HomeForm initial={sections.home_about} />
            )}
            {active === 'company_stats' && (
                <StatsForm initial={sections.company_stats} />
            )}
            {active === 'seo' && (
                <SeoForm
                    initial={sections.seo}
                    pages={seoPages}
                    limits={seoLimits}
                />
            )}
        </CMSLayout>
    );
}

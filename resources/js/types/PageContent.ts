export interface StatItem {
    value: string;
    label: string;
}

export interface TitledItem {
    title: string;
    description: string;
}

export interface CompanyStats {
    stats: StatItem[];
    group_stats: StatItem[];
    /** Home "Find Your Perfect Property" strip. Absent on content saved before it was editable. */
    search_stats?: StatItem[];
}

export const DEFAULT_SEARCH_STATS: StatItem[] = [
    { value: '124+', label: 'Properties Listed' },
    { value: '25+', label: 'Prime Locations' },
    { value: '3500+', label: 'Happy Clients' },
    { value: '17+', label: 'Years Experience' },
];

export interface AboutPageContent {
    hero_title: string;
    hero_subtitle: string;
    hero_credentials: string;
    story_heading: string;
    story_paragraphs: string[];
    years_value: string;
    years_label: string;
    values_heading: string;
    values_intro: string;
    values: TitledItem[];
    md_title: string;
    md_name: string;
    md_summary: string;
    md_image: string | null;
    md_image_url: string | null;
    hero_image?: string | null;
    hero_image_url?: string | null;
    story_image?: string | null;
    story_image_url?: string | null;
    cta_heading: string;
    cta_text: string;
    /** MD's Message page; empty values fall back to DEFAULT_MD_MESSAGE. */
    md_message_heading?: string;
    md_message_greeting?: string;
    md_message_body?: string;
    md_message_signoff?: string;
}

/** MD's Message page text shown until it is edited in the CMS (Page Content → About Page). */
export const DEFAULT_MD_MESSAGE = {
    heading: 'Message from MD',
    greeting: 'Dear Team Members and Stakeholders,',
    body: [
        'It is with great pleasure that I address you today. As we continue to navigate through an ever-evolving business landscape, I am consistently impressed by the dedication, innovation, and resilience demonstrated by each member of our organization.',
        'Our commitment to excellence remains unwavering, and together we have achieved remarkable milestones. Looking ahead, I am confident that our collaborative spirit and shared vision will propel us to even greater heights.',
        'Thank you for your continued trust and contribution to our collective success.',
    ].join('\n\n'),
    signoff: 'Best regards,',
};

/** Home hero headline shown until one is set in the CMS (Page Content → Home Page). */
export const DEFAULT_HOME_HERO_HEADLINE =
    'Shape Your Dreams With Alliance Builders Ltd.';

export interface HomeAboutContent {
    /** Home page hero headline; empty means DEFAULT_HOME_HERO_HEADLINE. */
    hero_headline?: string;
    heading: string;
    intro: string;
    services: TitledItem[];
    why_heading: string;
    why_text: string;
    features: (TitledItem & { stat: string })[];
    cta_heading: string;
    cta_text: string;
}

export interface SeoPageText {
    title: string;
    description: string;
}

/** Page Content → SEO: per-page overrides keyed as App\Services\Seo::PAGES; blank = built-in default. */
export type SeoContent = Record<string, SeoPageText>;

import { Head, usePage } from '@inertiajs/react';
import type { SeoProps } from '@/types/Seo';

/**
 * Title and meta tags from the page's `seo` prop. resources/views/app.blade.php
 * prints the same tags with the same `head-key`s into the server HTML for
 * crawlers; this keeps them current on client-side navigation.
 */
export default function Seo() {
    const seo = usePage().props.seo as SeoProps | undefined;

    if (!seo) {
        return null;
    }

    return (
        <Head>
            <title>{seo.full_title}</title>
            <meta head-key="robots" name="robots" content={seo.robots} />
            {seo.description && (
                <meta
                    head-key="description"
                    name="description"
                    content={seo.description}
                />
            )}
            <link head-key="canonical" rel="canonical" href={seo.canonical} />
            <meta
                head-key="og:site_name"
                property="og:site_name"
                content={seo.site_name}
            />
            <meta head-key="og:type" property="og:type" content={seo.type} />
            <meta
                head-key="og:title"
                property="og:title"
                content={seo.full_title}
            />
            {seo.description && (
                <meta
                    head-key="og:description"
                    property="og:description"
                    content={seo.description}
                />
            )}
            <meta head-key="og:url" property="og:url" content={seo.canonical} />
            {seo.image && (
                <meta
                    head-key="og:image"
                    property="og:image"
                    content={seo.image}
                />
            )}
            <meta
                head-key="twitter:card"
                name="twitter:card"
                content={seo.image ? 'summary_large_image' : 'summary'}
            />
            <meta
                head-key="twitter:title"
                name="twitter:title"
                content={seo.full_title}
            />
            {seo.description && (
                <meta
                    head-key="twitter:description"
                    name="twitter:description"
                    content={seo.description}
                />
            )}
            {seo.image && (
                <meta
                    head-key="twitter:image"
                    name="twitter:image"
                    content={seo.image}
                />
            )}
            {seo.schema && (
                <script
                    head-key="schema"
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: jsonLd(seo.schema) }}
                />
            )}
        </Head>
    );
}

/** JSON for a <script> tag, escaped like PHP's JSON_HEX_TAG in app.blade.php. */
function jsonLd(schema: Record<string, unknown>): string {
    return JSON.stringify(schema)
        .replace(/</g, '\\u003C')
        .replace(/>/g, '\\u003E');
}

/** The `seo` prop built by App\Services\Seo (shared on every page, overridden per public page). */
export interface SeoProps {
    title: string;
    full_title: string;
    description: string;
    canonical: string;
    image: string | null;
    type: string;
    robots: string;
    site_name: string;
    /** schema.org JSON-LD graph; null on noindex pages. */
    schema: Record<string, unknown> | null;
}

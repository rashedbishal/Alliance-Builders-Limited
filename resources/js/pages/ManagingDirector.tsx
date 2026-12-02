import manager from "@/assets/images/people/manager.webp";
import PageBreadcrumb from '@/components/PageBreadcrumb';
import AppLayout from '@/layouts/AppLayout';
import { DEFAULT_MD_MESSAGE } from '@/types/PageContent';

/** Content from the CMS (Page Content → About Page); empty values fall back to the defaults. */
interface MdContent {
    title?: string;
    image_url?: string | null;
    heading?: string;
    greeting?: string;
    body?: string;
    signoff?: string;
}

export default function ManagingDirector({ mdName, md = {} }: { mdName?: string; md?: MdContent }) {
    const title = md.title?.trim() || 'Managing Director';
    const heading = md.heading?.trim() || DEFAULT_MD_MESSAGE.heading;
    const greeting = md.greeting?.trim() || DEFAULT_MD_MESSAGE.greeting;
    const signoff = md.signoff?.trim() || DEFAULT_MD_MESSAGE.signoff;
    // Paragraphs are separated by a blank line in the CMS.
    const paragraphs = (md.body?.trim() || DEFAULT_MD_MESSAGE.body)
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);

    return (
        <AppLayout>
            <div className="min-h-screen bg-black">
                {/* Header */}
                <div className="bg-black pt-30 shadow-sm">
                    <div className="mx-auto max-w-7xl px-4 py-6 text-center sm:px-6 lg:px-8">
                        <PageBreadcrumb
                            items={[{ label: title }]}
                            className="mb-4"
                        />
                        <h1 className="text-3xl font-bold text-white">{heading}</h1>
                    </div>
                </div>

                {/* Main Content */}
                <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
                    <div className="rounded-lg bg-gray-800 p-8 shadow-md lg:w-[85%]">
                        <div className="grid grid-cols-1 items-center gap-8 lg:w-[125%] lg:grid-cols-3">
                            {/* Text Content - Left Side (2/3 width) */}
                            <div className="order-2 space-y-4 text-white lg:col-span-2">
                                <p className="leading-relaxed">{greeting}</p>
                                {paragraphs.map((paragraph, index) => (
                                    // Single line breaks inside a paragraph are kept.
                                    <p key={index} className="leading-relaxed whitespace-pre-line">
                                        {paragraph}
                                    </p>
                                ))}
                                <p className="mt-6 leading-relaxed">
                                    {signoff}
                                    <br />
                                    {mdName && (
                                        <>
                                            <span className="font-semibold">{mdName}</span>
                                            <br />
                                        </>
                                    )}
                                    <span className="font-semibold">{title}</span>
                                </p>
                            </div>

                            {/* Image - Right Side (1/3 width) */}
                            <div className="lg:order-2 lg:col-span-1">
                                <img
                                    src={md.image_url || manager}
                                    alt={mdName ? `${mdName}, ${title}` : title}
                                    className="h-auto w-full rounded-lg shadow-lg"
                                />
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        </AppLayout>
    );
}

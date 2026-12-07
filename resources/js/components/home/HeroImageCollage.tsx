import { Link, usePage } from '@inertiajs/react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import BlurText from '@/components/ui/shadcn-io/blur-text/index';
import type { Carousel } from '@/types/Carousel';
import {
    DEFAULT_HOME_HERO_HEADLINE,
    type HomeAboutContent,
} from '@/types/PageContent';
import { CarouselImageUrl } from '@/utils/carousel/carouselImageUrl';

/** One-time zoom-out on page load: each strip starts at this scale and eases out to 1, then stays. */
const REST_ZOOM_FROM = 1.06;
const REST_ZOOM_SECONDS = 16;

interface ProjectItem {
    id: number;
    name: string;
    slug: string;
}

const HeroImageCollage = () => {
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const {
        carousels = [],
        projects = [],
        homeAbout,
    } = usePage<{
        carousels?: Carousel[];
        projects?: ProjectItem[];
        homeAbout?: Partial<HomeAboutContent>;
    }>().props;
    const headline =
        homeAbout?.hero_headline?.trim() || DEFAULT_HOME_HERO_HEADLINE;

    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    // Touch screens get no image zoom, tilt or colour filter: together they made the strips
    // blink and flash squares on an Android phone (Redmi Note 12 5G, Chrome and Edge).
    const [isTouch] = useState(
        () => window.matchMedia('(pointer: coarse)').matches,
    );
    const [loadedImages, setLoadedImages] = useState<Record<number, boolean>>(
        {},
    );
    const markLoaded = (index: number) =>
        setLoadedImages((prev) =>
            prev[index] ? prev : { ...prev, [index]: true },
        );

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const dynamicCarousels = isMobile
        ? (carousels ?? []).slice(0, 3)
        : (carousels ?? []);

    // Width of the expanded strip (flex 6 against 0.8 for each of the others). Content sized to it
    // keeps its layout while a strip's width animates; the strip only reveals or clips it.
    const expandedWidth = `calc(100cqw * 6 / ${6 + 0.8 * (dynamicCarousels.length - 1)})`;

    return (
        <section className="@container relative flex h-screen min-h-screen w-full items-center justify-center overflow-hidden">
            {/* Overlay: hidden while a strip is expanded. Tied to the strips, not to hovering the section,
              which a phone does not report again after navigating back to this page. */}
            {activeIndex === null && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{
                        duration: 3.0, // ← change this value (in seconds)
                        ease: 'easeOut',
                    }}
                    className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/20 p-4"
                >
                    <BlurText
                        as="h1"
                        className="text-blue-shadow justify-center text-3xl font-bold text-white sm:text-5xl md:text-6xl"
                        text={headline}
                    />
                </motion.div>
            )}
            <div className="relative flex h-full w-full flex-row gap-0">
                {dynamicCarousels.map((carousel, index) => {
                    const targetSlug =
                        carousel.project?.slug ||
                        projects.find(
                            (p) =>
                                p.name.toLowerCase().trim() ===
                                carousel.property_name?.toLowerCase().trim(),
                        )?.slug;

                    return (
                        <div
                            key={index}
                            className={`relative overflow-hidden transition-all duration-1200 ease-in-out ${
                                activeIndex === index
                                    ? 'flex-[6]'
                                    : activeIndex !== null
                                      ? 'flex-[0.8]'
                                      : 'flex-1'
                            }`}
                            onMouseEnter={() => setActiveIndex(index)}
                            onMouseLeave={() => setActiveIndex(null)}
                            // A tap can arrive without a mouseenter (see the overlay note above).
                            onClick={() => setActiveIndex(index)}
                            style={{ transitionDuration: '1200ms' }}
                        >
                            {/* Gradient Overlay */}
                            <div
                                className={`pointer-events-none absolute inset-0 z-10 transition-all duration-[1200ms] ${
                                    activeIndex === index
                                        ? 'bg-gradient-to-br from-black/0 to-black/0'
                                        : 'bg-gradient-to-br from-black/60 to-black/30'
                                }`}
                            />

                            {/* Radial Glow */}
                            <div
                                className={`bg-radial-gradient pointer-events-none absolute inset-0 z-20 transition-opacity duration-[1200ms] ${
                                    activeIndex === index
                                        ? 'opacity-100'
                                        : 'opacity-0'
                                }`}
                                style={{
                                    transitionDuration: '1200ms',
                                    background:
                                        'radial-gradient(circle at center, rgba(255,255,255,0.2) 0%, transparent 70%)',
                                }}
                            />

                            {/* Image: one-time zoom-out, done in CSS (.hero-zoom-layer in app.css) so it runs on the
                          compositor and stays smooth; starts once the image has loaded, hover never restarts it. */}
                            <div
                                className={
                                    isTouch
                                        ? 'h-full w-full'
                                        : loadedImages[index]
                                          ? 'hero-zoom-layer is-zooming h-full w-full'
                                          : 'hero-zoom-layer h-full w-full'
                                }
                                style={
                                    {
                                        '--hero-zoom-from': REST_ZOOM_FROM,
                                        '--hero-zoom-duration': `${REST_ZOOM_SECONDS}s`,
                                        '--hero-zoom-delay': `${index * 0.25}s`,
                                        // Touch screens: a fixed-size, centred image that the strip only
                                        // clips, so it is not resized on every frame.
                                        ...(isTouch && {
                                            width: expandedWidth,
                                            marginLeft: `calc(50% - ${expandedWidth} / 2)`,
                                        }),
                                    } as React.CSSProperties
                                }
                            >
                                <motion.img
                                    src={CarouselImageUrl(carousel.image)}
                                    alt={carousel.property_name}
                                    className="h-full w-full object-cover"
                                    ref={(el) => {
                                        // Image may already be complete (cache/SSR) before onLoad is attached.
                                        if (el?.complete && el.naturalWidth)
                                            markLoaded(index);
                                    }}
                                    onLoad={() => markLoaded(index)}
                                    initial={false}
                                    animate={
                                        isTouch
                                            ? {}
                                            : activeIndex === index
                                              ? {
                                                    scale: 1.15,
                                                    rotate: [0, 2.5, 0],
                                                    filter: 'brightness(1.1) grayscale(0%)',
                                                }
                                              : {
                                                    scale: 1,
                                                    rotate: 0,
                                                    filter: 'brightness(0.75) grayscale(0.3)',
                                                }
                                    }
                                    transition={{
                                        duration: 1.2,
                                        ease: 'easeOut',
                                    }}
                                />
                            </div>

                            {/* Text Overlay */}
                            <div
                                className={`absolute right-0 bottom-0 left-0 z-30 bg-gradient-to-t from-black/95 via-black/60 to-transparent px-8 py-16 transition-transform duration-[1200ms] sm:px-12 sm:py-10 ${
                                    activeIndex === index
                                        ? 'translate-y-0'
                                        : 'translate-y-full'
                                }`}
                                style={{
                                    width: expandedWidth,
                                    transitionTimingFunction:
                                        'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
                                    transitionDuration: '1200ms',
                                }}
                            >
                                {targetSlug ? (
                                    <Link
                                        href={`/${targetSlug}`}
                                        className="group/title block max-w-fit"
                                    >
                                        <div className="mb-2 flex items-center gap-3">
                                            <h2
                                                className={`text-3xl font-bold text-white transition-all duration-500 group-hover/title:text-amber-400 sm:text-4xl md:text-5xl ${
                                                    activeIndex === index
                                                        ? 'translate-y-0 scale-100 opacity-100'
                                                        : 'translate-y-8 scale-75 opacity-0'
                                                }`}
                                                style={{
                                                    transitionTimingFunction:
                                                        'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
                                                }}
                                            >
                                                {carousel.property_name}
                                            </h2>
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white shadow-lg backdrop-blur-md transition-all duration-500 group-hover/title:scale-110 group-hover/title:border-amber-400 group-hover/title:bg-amber-400 group-hover/title:text-slate-950">
                                                <ArrowUpRight className="h-5 w-5 transition-transform group-hover/title:translate-x-0.5 group-hover/title:-translate-y-0.5" />
                                            </div>
                                        </div>
                                    </Link>
                                ) : (
                                    <h2
                                        className={`mb-2 text-3xl font-bold text-white transition-all duration-[1200ms] sm:text-4xl md:text-5xl ${
                                            activeIndex === index
                                                ? 'translate-y-0 scale-100 opacity-100'
                                                : 'translate-y-8 scale-75 opacity-0'
                                        }`}
                                    >
                                        {carousel.property_name}
                                    </h2>
                                )}

                                <p
                                    className={`max-w-2xl text-base text-white/90 transition-all duration-[1200ms] sm:text-lg ${
                                        activeIndex === index
                                            ? 'translate-x-0 opacity-100'
                                            : '-translate-x-8 opacity-0'
                                    }`}
                                    style={{
                                        transitionTimingFunction:
                                            'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
                                    }}
                                >
                                    {carousel.description}
                                </p>
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
};

export default HeroImageCollage;

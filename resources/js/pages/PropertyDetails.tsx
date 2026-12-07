import { usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Bath,
    Bed,
    Building2,
    Car,
    CheckCircle2,
    Hash,
    MapPin,
    Ruler,
    Square,
    ChevronLeft,
    ChevronRight,
    Expand,
    Heart,
    Waves,
    ShieldCheck,
    FlameKindling,
    Wifi,
    ArrowUpDown,
    Armchair,
    Baby,
    Blinds,
    Cctv,
    ConciergeBell,
    Droplets,
    Dumbbell,
    FireExtinguisher,
    Flower2,
    Footprints,
    HandHeart,
    Phone,
    PlugZap,
    Trees,
    Tv,
    UtensilsCrossed,
    Zap,
    Calendar,
    CookingPot,
    Fence,
    Sofa,
    Warehouse,
    Video,
    Home,
} from 'lucide-react';
import React, { useState, useRef, useEffect } from 'react';
import { Autoplay, Keyboard, A11y } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import type { Swiper as SwiperClass } from 'swiper/types';
import Lightbox from 'yet-another-react-lightbox';
import Counter from 'yet-another-react-lightbox/plugins/counter';
import Fullscreen from 'yet-another-react-lightbox/plugins/fullscreen';
import Thumbnails from 'yet-another-react-lightbox/plugins/thumbnails';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import SurroundingsSection from '@/components/HotelDetails/SurroundingsSection';
import MapComponent from '@/components/MapComponent';
import PageBreadcrumb from '@/components/PageBreadcrumb';
import SavedAnimation from '@/components/SavedAnimation';
import ScrollAnimation from '@/components/ScrollAnimation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useFavorites } from '@/hooks/useFavorites';
import AppLayout from '@/layouts/AppLayout';
import { BUY_SHARE_URL } from '@/lib/buyShare';
import { isHandoverType, isHotelType } from '@/lib/projectType';
import type { Project } from '@/types/Project';

import 'swiper/css';
import 'swiper/css/a11y';
import 'yet-another-react-lightbox/styles.css';
import 'yet-another-react-lightbox/plugins/counter.css';
import 'yet-another-react-lightbox/plugins/thumbnails.css';

const PropertyDetail = () => {
    const { projectDetails } = usePage<{ projectDetails: Project }>().props;
    const { isFavorite, toggleFavorite, SAVED_EVENT } = useFavorites();
    const [activeImage, setActiveImage] = useState(0);
    // Slide direction for the hero image transition: 1 = next (from right), -1 = previous.
    const [slideDirection, setSlideDirection] = useState(1);
    const [showSaved, setShowSaved] = useState(false);

    // Gallery State
    const gallerySwiperRef = useRef<SwiperClass | null>(null);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const [lightboxIndex, setLightboxIndex] = useState(0);
    // True while the browser's native fullscreen mode is active — the thumbnail
    // strip is dropped in that state so the image itself can claim the full
    // width/height of the screen, matching how a native media viewer behaves.
    const [isImmersiveFullscreen, setIsImmersiveFullscreen] = useState(false);
    // --- DATA HELPERS ---
    const images =
        projectDetails?.project_images?.map((img) => `/${img.image}`) ?? [];
    const primaryImage = images[0] ?? '/placeholder-property.jpg';

    const showImage = (index: number, direction?: number) => {
        if (images.length === 0) return;
        const next = (index + images.length) % images.length;
        setSlideDirection(direction ?? (next >= activeImage ? 1 : -1));
        setActiveImage(next);
    };

    // Auto-advance the hero image on mobile, where it behaves as a carousel (no side thumbnails).
    // Restarts whenever the image changes, so a swipe or tap gets a full 4s before the next slide.
    useEffect(() => {
        if (images.length <= 1) return;
        const timer = setTimeout(() => {
            setSlideDirection(1);
            setActiveImage((prev) => (prev + 1) % images.length);
        }, 4000);
        return () => clearTimeout(timer);
    }, [images.length, activeImage]);

    useEffect(() => {
        const handleSaved = (event: Event) => {
            const customEvent = event as CustomEvent;
            if (
                customEvent.detail.id === projectDetails?.id &&
                customEvent.detail.isSaved
            ) {
                setShowSaved(true);
            }
        };

        window.addEventListener(SAVED_EVENT, handleSaved);
        return () => window.removeEventListener(SAVED_EVENT, handleSaved);
    }, [projectDetails?.id, SAVED_EVENT]);

    if (!projectDetails) return null;

    // Dates are free text from the CMS ("2027", "Mar 2027", "06 Mar 2027"), shown as typed.
    const formatDate = (value: string | null) => value?.trim() || 'TBA';

    // Handover projects are complete; every other status is still being built.
    const isReady = isHandoverType(projectDetails.project_type?.name);

    // Only hotel projects sell shares.
    const isHotel = isHotelType(projectDetails.project_type?.name);

    // First matching keyword wins, so more specific names come first.
    // Facilities added later in the CMS fall back to a checkmark.
    const FACILITY_ICONS: [string[], typeof CheckCircle2][] = [
        [['wifi', 'wi-fi', 'internet'], Wifi],
        [['fire'], FireExtinguisher],
        [['pool', 'swim'], Waves],
        [['cctv', 'camera'], Cctv],
        [['security', 'guard', 'reception'], ShieldCheck],
        [['lift', 'elevator'], ArrowUpDown],
        [['gym', 'fitness'], Dumbbell],
        [['generator'], Zap],
        [['substation', 'electric'], PlugZap],
        [['pump', 'water'], Droplets],
        [['garden', 'park', 'green'], Trees],
        [['sitting', 'lounge', 'seating'], Armchair],
        [['kid', 'child', 'play'], Baby],
        [['prayer', 'mosque'], HandHeart],
        [['spa', 'massage'], Flower2],
        [['dining', 'room service'], ConciergeBell],
        [['restaurant', 'cafe', 'food'], UtensilsCrossed],
        [['hall', 'community', 'convention'], Building2],
        [['intercom', 'phone'], Phone],
        [['tv', 'cable', 'satellite'], Tv],
        [['walkway', 'jogging', 'track'], Footprints],
        [['window', 'curtain', 'blind'], Blinds],
        [['bbq', 'barbecue'], FlameKindling],
    ];

    const getFacilityIcon = (name: string) => {
        const n = name.toLowerCase();
        return (
            FACILITY_ICONS.find(([keywords]) =>
                keywords.some((k) => n.includes(k)),
            )?.[1] ?? CheckCircle2
        );
    };

    const isPlainNumber = (v?: string | null) =>
        !!v && /^\d[\d,.]*$/.test(v.trim());

    const unitSpecs: {
        label: string;
        value?: string | null;
        icon: typeof Bed;
        full?: boolean;
    }[] = [
        {
            label: 'Apartment Size',
            // Free text and possibly long: add the unit only to a bare number, and show it in full.
            value: isPlainNumber(projectDetails.details?.apartment_size)
                ? `${projectDetails.details?.apartment_size?.trim()} sq ft`
                : projectDetails.details?.apartment_size?.trim(),
            icon: Ruler,
            full: true,
        },
        { label: 'Bedroom', value: projectDetails.details?.bedroom, icon: Bed },
        {
            label: 'Bathroom',
            value: projectDetails.details?.bathroom,
            icon: Bath,
        },
        {
            label: 'Balcony',
            value: projectDetails.details?.balcony,
            icon: CheckCircle2,
        },
        {
            label: 'Kitchen',
            value: projectDetails.details?.kitchen,
            icon: CheckCircle2,
        },
        {
            label: 'Living & Dining',
            value: projectDetails.details?.living_dining,
            icon: CheckCircle2,
        },
        {
            label: 'Parking Slots',
            value: projectDetails.details?.parking,
            icon: Car,
        },
        {
            label: 'Garage No.',
            value: projectDetails.details?.garage_no,
            icon: Car,
        },
        {
            label: 'Garage Size',
            // Free text: only add the unit to a bare number (e.g. "120"), not to "120 sq ft".
            value: isPlainNumber(projectDetails.details?.garage_size)
                ? `${projectDetails.details?.garage_size?.trim()} sq ft`
                : projectDetails.details?.garage_size,
            icon: Ruler,
        },
    ].filter((spec) => spec.value && spec.value !== '0');

    const facilities = projectDetails.facilities ?? [];

    const totalImages = images.length;
    const progress =
        totalImages > 0
            ? Math.min(((currentIndex + 1) / totalImages) * 100, 100)
            : 0;

    const openLightboxAt = (index: number) => {
        setLightboxIndex(index);
        setLightboxOpen(true);
    };

    return (
        <>
            <SavedAnimation show={showSaved} />
            <AppLayout>
                <div className="bg-[#0a0a0a] text-white selection:bg-primary/30">
                    <div className="container mx-auto max-w-7xl px-4 pt-36 sm:px-6 lg:px-8 lg:pt-30">
                        <PageBreadcrumb
                            items={[
                                { label: 'Properties', href: '/properties' },
                                { label: projectDetails.name },
                            ]}
                        />
                    </div>

                    {/* Hero + Gallery */}
                    <section className="container mx-auto mb-6 max-w-7xl px-4 pt-4 pb-4 sm:px-6 lg:mb-8 lg:px-8 lg:pb-6">
                        <ScrollAnimation>
                            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-stretch">
                                {/* Desktop thumbnails: absolutely filled so the column always matches the big image's height */}
                                <div className="hidden lg:relative lg:block">
                                    <div className="absolute inset-0 grid grid-rows-3 gap-3 overflow-hidden">
                                        {[0, 1, 2].map((index) => {
                                            const img = images[index];
                                            if (!img) {
                                                return (
                                                    <div
                                                        key={`thumb-slot-${index}`}
                                                        className="h-full min-h-0 w-full"
                                                        aria-hidden
                                                    />
                                                );
                                            }

                                            return (
                                                <motion.button
                                                    key={index}
                                                    type="button"
                                                    onClick={() =>
                                                        showImage(index)
                                                    }
                                                    className={`relative h-full max-h-full min-h-0 w-full overflow-hidden rounded-2xl border transition-all duration-300 ${
                                                        activeImage === index
                                                            ? 'border-sky-400/80 shadow-lg shadow-sky-500/40'
                                                            : 'border-white/10 hover:border-sky-400/50'
                                                    }`}
                                                    whileHover={{ scale: 1.02 }}
                                                >
                                                    <img
                                                        src={img}
                                                        alt={`${projectDetails.name}, view ${index + 1}`}
                                                        loading="lazy"
                                                        className="h-full w-full object-cover"
                                                    />
                                                    {activeImage === index && (
                                                        <div className="pointer-events-none absolute inset-0 bg-sky-500/20" />
                                                    )}
                                                </motion.button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Desktop: 16:9 box (the CMS's recommended 1920×1080), narrowed on short windows so it always fits on screen */}
                                <div className="relative h-[55svh] max-h-[620px] min-h-[300px] w-full overflow-hidden rounded-3xl border border-cyan-200/15 bg-gradient-to-br from-cyan-400/10 via-slate-900/60 to-slate-950/80 lg:aspect-video lg:h-auto lg:max-h-none lg:min-h-0 lg:max-w-[calc((100dvh-11.75rem)*16/9)] lg:self-start">
                                    {/* Slides in from the swipe direction; drag left/right to change photo */}
                                    <AnimatePresence
                                        initial={false}
                                        custom={slideDirection}
                                    >
                                        <motion.div
                                            key={activeImage}
                                            custom={slideDirection}
                                            variants={{
                                                enter: (d: number) => ({
                                                    x: `${d * 18}%`,
                                                    opacity: 0,
                                                    scale: 1.06,
                                                }),
                                                center: {
                                                    x: 0,
                                                    opacity: 1,
                                                    scale: 1,
                                                },
                                                exit: (d: number) => ({
                                                    x: `${d * -12}%`,
                                                    opacity: 0,
                                                    scale: 1,
                                                }),
                                            }}
                                            initial="enter"
                                            animate="center"
                                            exit="exit"
                                            transition={{
                                                duration: 0.7,
                                                ease: [0.22, 1, 0.36, 1],
                                            }}
                                            drag={
                                                images.length > 1 ? 'x' : false
                                            }
                                            dragConstraints={{
                                                left: 0,
                                                right: 0,
                                            }}
                                            dragElastic={0.25}
                                            onDragEnd={(_, info) => {
                                                if (
                                                    info.offset.x < -50 ||
                                                    info.velocity.x < -400
                                                ) {
                                                    showImage(
                                                        activeImage + 1,
                                                        1,
                                                    );
                                                } else if (
                                                    info.offset.x > 50 ||
                                                    info.velocity.x > 400
                                                ) {
                                                    showImage(
                                                        activeImage - 1,
                                                        -1,
                                                    );
                                                }
                                            }}
                                            style={{ touchAction: 'pan-y' }}
                                            className="absolute inset-0 h-full w-full cursor-grab overflow-hidden active:cursor-grabbing lg:cursor-default"
                                        >
                                            {images[activeImage] && (
                                                <>
                                                    {/* Desktop: blurred copy fills any bands left by a non-16:9 photo */}
                                                    <img
                                                        src={
                                                            images[activeImage]
                                                        }
                                                        alt=""
                                                        aria-hidden
                                                        draggable={false}
                                                        className="absolute inset-0 hidden h-full w-full scale-110 object-cover blur-2xl brightness-50 select-none lg:block"
                                                    />
                                                    <img
                                                        src={
                                                            images[activeImage]
                                                        }
                                                        alt={
                                                            projectDetails.name
                                                        }
                                                        draggable={false}
                                                        className="relative h-full w-full object-cover object-center select-none lg:object-contain"
                                                    />
                                                </>
                                            )}
                                            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgb(2_6_23/0.9)_0%,rgb(2_6_23/0.65)_16%,rgb(2_6_23/0.25)_32%,transparent_52%)]" />
                                        </motion.div>
                                    </AnimatePresence>

                                    {/* Photo counter (phones/tablets) */}
                                    {images.length > 1 && (
                                        <div className="absolute top-5 left-5 z-20 flex items-center gap-1 rounded-full border border-white/20 bg-black/45 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md lg:hidden">
                                            <span className="relative inline-flex h-4 w-3 justify-center overflow-hidden tabular-nums">
                                                <AnimatePresence
                                                    initial={false}
                                                    mode="popLayout"
                                                >
                                                    <motion.span
                                                        key={activeImage}
                                                        initial={{
                                                            y: 12,
                                                            opacity: 0,
                                                        }}
                                                        animate={{
                                                            y: 0,
                                                            opacity: 1,
                                                        }}
                                                        exit={{
                                                            y: -12,
                                                            opacity: 0,
                                                        }}
                                                        transition={{
                                                            duration: 0.35,
                                                            ease: [
                                                                0.22, 1, 0.36,
                                                                1,
                                                            ],
                                                        }}
                                                    >
                                                        {activeImage + 1}
                                                    </motion.span>
                                                </AnimatePresence>
                                            </span>
                                            <span className="text-white/60">
                                                / {images.length}
                                            </span>
                                        </div>
                                    )}

                                    <motion.button
                                        type="button"
                                        onClick={() =>
                                            toggleFavorite(projectDetails.id)
                                        }
                                        aria-pressed={isFavorite(
                                            projectDetails.id,
                                        )}
                                        aria-label={
                                            isFavorite(projectDetails.id)
                                                ? 'Remove from favorites'
                                                : 'Add to favorites'
                                        }
                                        initial={{ opacity: 0, scale: 0.8 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        whileHover={{ scale: 1.08 }}
                                        whileTap={{ scale: 0.92 }}
                                        transition={{
                                            duration: 0.4,
                                            delay: 0.2,
                                        }}
                                        className={`absolute top-5 right-5 z-20 flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition-colors duration-300 md:top-6 md:right-6 ${
                                            isFavorite(projectDetails.id)
                                                ? 'border-red-400/60 bg-red-500/15 shadow-[0_4px_24px_rgba(239,68,68,0.35)]'
                                                : 'border-white/20 bg-black/40 hover:border-white/40 hover:bg-black/60'
                                        }`}
                                    >
                                        <Heart
                                            className={`h-5 w-5 transition-all duration-300 ${
                                                isFavorite(projectDetails.id)
                                                    ? 'scale-110 fill-red-500 text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.9)]'
                                                    : 'text-white'
                                            }`}
                                        />
                                    </motion.button>

                                    {images.length > 1 && (
                                        <div className="absolute bottom-16 left-1/2 z-10 flex -translate-x-1/2 gap-2 sm:bottom-[4.5rem] lg:hidden">
                                            {images.map((_, index) => (
                                                <button
                                                    key={index}
                                                    type="button"
                                                    onClick={() =>
                                                        showImage(index)
                                                    }
                                                    aria-label={`Go to image ${index + 1}`}
                                                    className={`h-1.5 rounded-full transition-all duration-300 ${
                                                        activeImage === index
                                                            ? 'w-6 bg-cyan-300'
                                                            : 'w-1.5 bg-white/40'
                                                    }`}
                                                />
                                            ))}
                                        </div>
                                    )}

                                    <div className="pointer-events-none absolute inset-0">
                                        <div className="absolute top-10 -left-32 h-64 w-64 rounded-full bg-cyan-400/25 blur-3xl" />
                                        <div className="absolute right-0 bottom-0 h-64 w-64 rounded-full bg-sky-400/15 blur-3xl" />
                                        <div className="absolute top-0 left-1/3 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl" />
                                    </div>

                                    <div className="absolute inset-x-0 bottom-0 z-10 hidden flex-col gap-3 px-6 pt-20 pb-6 md:px-10 md:pb-8 lg:flex">
                                        <Badge className="w-fit bg-gradient-to-r from-cyan-300 to-sky-400 px-4 py-1.5 text-sm font-semibold text-slate-950">
                                            {isReady
                                                ? 'Ready to Move'
                                                : 'Under Construction'}
                                        </Badge>

                                        <div>
                                            <h1 className="mb-2 text-2xl font-semibold tracking-tight md:text-3xl lg:text-4xl">
                                                {projectDetails.name}
                                            </h1>
                                            <div className="flex items-center text-sm text-slate-200/90">
                                                <MapPin className="mr-2 h-4 w-4 flex-shrink-0 text-sky-300" />
                                                <span>
                                                    {projectDetails.address ??
                                                        'Address to be announced'}
                                                </span>
                                            </div>
                                        </div>

                                        {isHotel && (
                                            <Button
                                                asChild
                                                size="lg"
                                                className="w-fit bg-cyan-500/90 hover:bg-cyan-500"
                                            >
                                                <a
                                                    href={BUY_SHARE_URL}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                >
                                                    Buy Share Now
                                                </a>
                                            </Button>
                                        )}
                                    </div>
                                </div>

                                {/* Phones/tablets: details on a glass card overlapping the photo's bottom edge, always readable */}
                                <motion.div
                                    initial="hidden"
                                    animate="show"
                                    variants={{
                                        hidden: { opacity: 0, y: 48 },
                                        show: {
                                            opacity: 1,
                                            y: 0,
                                            transition: {
                                                duration: 0.8,
                                                ease: [0.22, 1, 0.36, 1],
                                                delay: 0.25,
                                                when: 'beforeChildren',
                                                staggerChildren: 0.09,
                                            },
                                        },
                                    }}
                                    className="relative z-20 mx-3 -mt-16 rounded-3xl border border-white/10 bg-slate-900/85 p-5 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:mx-6 sm:p-7 lg:hidden"
                                >
                                    {(() => {
                                        const item = {
                                            hidden: { opacity: 0, y: 14 },
                                            show: {
                                                opacity: 1,
                                                y: 0,
                                                transition: {
                                                    duration: 0.55,
                                                    ease: [
                                                        0.22, 1, 0.36, 1,
                                                    ] as const,
                                                },
                                            },
                                        };
                                        const facts = [
                                            {
                                                icon: Bed,
                                                value: projectDetails.details
                                                    ?.bedroom,
                                                label: 'Beds',
                                            },
                                            {
                                                icon: Ruler,
                                                value: projectDetails.details
                                                    ?.apartment_size,
                                                label: isPlainNumber(
                                                    projectDetails.details
                                                        ?.apartment_size,
                                                )
                                                    ? 'Sq Ft'
                                                    : 'Size',
                                            },
                                            {
                                                icon: Calendar,
                                                value:
                                                    projectDetails.handover_date?.trim() ||
                                                    null,
                                                label: 'Handover',
                                            },
                                        ].filter(
                                            (f) => f.value && f.value !== '0',
                                        );

                                        return (
                                            <>
                                                <motion.div variants={item}>
                                                    <span className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-300 to-sky-400 px-3.5 py-1 text-xs font-semibold text-slate-950 sm:text-sm">
                                                        <span className="relative flex h-2 w-2">
                                                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-slate-950/60" />
                                                            <span className="relative inline-flex h-2 w-2 rounded-full bg-slate-950" />
                                                        </span>
                                                        {isReady
                                                            ? 'Ready to Move'
                                                            : 'Under Construction'}
                                                    </span>
                                                </motion.div>

                                                <motion.h1
                                                    variants={item}
                                                    className="mt-3 text-2xl leading-tight font-semibold tracking-tight text-white sm:text-3xl"
                                                >
                                                    {projectDetails.name}
                                                </motion.h1>

                                                <motion.div
                                                    variants={item}
                                                    className="mt-2 flex items-start text-sm leading-snug text-slate-300"
                                                >
                                                    <MapPin className="mt-0.5 mr-2 h-4 w-4 flex-shrink-0 text-sky-300" />
                                                    <span>
                                                        {projectDetails.address ??
                                                            'Address to be announced'}
                                                    </span>
                                                </motion.div>

                                                {isHotel && (
                                                    <motion.div
                                                        variants={item}
                                                        className="mt-4"
                                                    >
                                                        <Button
                                                            asChild
                                                            size="lg"
                                                            className="w-full bg-cyan-500/90 hover:bg-cyan-500"
                                                        >
                                                            <a
                                                                href={
                                                                    BUY_SHARE_URL
                                                                }
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                            >
                                                                Buy Share Now
                                                            </a>
                                                        </Button>
                                                    </motion.div>
                                                )}

                                                {facts.length > 0 && (
                                                    <motion.div
                                                        variants={item}
                                                        className="mt-5 grid divide-x divide-white/10 border-t border-white/10 pt-4"
                                                        style={{
                                                            gridTemplateColumns: `repeat(${facts.length}, minmax(0, 1fr))`,
                                                        }}
                                                    >
                                                        {facts.map((fact) => (
                                                            <div
                                                                key={fact.label}
                                                                className="flex flex-col items-center gap-1 px-2 text-center"
                                                            >
                                                                <fact.icon className="h-4 w-4 text-sky-300" />
                                                                <span className="w-full truncate text-sm font-semibold text-white sm:text-base">
                                                                    {fact.value}
                                                                </span>
                                                                <span className="text-[11px] tracking-wide text-white/50 uppercase">
                                                                    {fact.label}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </motion.div>
                                                )}
                                            </>
                                        );
                                    })()}
                                </motion.div>
                            </div>
                        </ScrollAnimation>
                    </section>

                    {/* 2. AT A GLANCE */}
                    <section className="border-b border-white/5 py-16 sm:py-20 lg:py-24">
                        <div className="container mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-start lg:gap-16 lg:px-8">
                            <div className="lg:col-span-5">
                                <span className="text-xs font-bold tracking-[0.3em] text-sky-400 uppercase">
                                    Project Overview
                                </span>
                                <h2 className="mt-4 mb-6 text-lg leading-relaxed font-light text-white/85 sm:text-xl">
                                    {projectDetails.description}
                                </h2>
                                <div className="flex items-center gap-3 text-sm text-white/60">
                                    <Home className="h-4 w-4 text-sky-400" />
                                    <span>
                                        Project ID: {projectDetails.project_id}
                                    </span>
                                </div>
                                {isHotel && (
                                    <Button
                                        asChild
                                        size="lg"
                                        className="mt-6 w-full bg-cyan-500/90 hover:bg-cyan-500 sm:w-auto"
                                    >
                                        <a
                                            href={BUY_SHARE_URL}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            Buy Share Now
                                        </a>
                                    </Button>
                                )}
                            </div>
                            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:rounded-3xl md:grid-cols-3 lg:col-span-7">
                                {[
                                    {
                                        // The project's overall size, shown exactly as typed in the CMS (unit included).
                                        label: 'Project Size',
                                        value: projectDetails.size,
                                        icon: Square,
                                    },
                                    {
                                        label: 'Total Floors',
                                        value: projectDetails.floors,
                                        icon: Building2,
                                    },
                                    {
                                        label: 'Launch',
                                        value: formatDate(
                                            projectDetails.construction_start_date,
                                        ),
                                        icon: Calendar,
                                    },
                                    {
                                        label: 'Handover',
                                        value: formatDate(
                                            projectDetails.handover_date,
                                        ),
                                        icon: CheckCircle2,
                                    },
                                    {
                                        label: 'Parking',
                                        value: projectDetails.details?.parking,
                                        icon: Car,
                                    },
                                    {
                                        label: 'Project ID',
                                        value: projectDetails.project_id,
                                        icon: Hash,
                                    },
                                ].map((stat, i) => (
                                    <div
                                        key={i}
                                        className="group relative bg-[#0a0a0a] p-5 sm:p-6 lg:p-8"
                                    >
                                        <stat.icon className="mb-3 h-4 w-4 text-white/40 transition-all duration-300 group-hover:text-primary sm:mb-4 sm:h-5 sm:w-5" />
                                        <div className="mb-1 text-[10px] tracking-widest text-white/40 uppercase sm:text-xs">
                                            {stat.label}
                                        </div>
                                        <div className="text-lg font-medium break-words sm:text-xl">
                                            {stat.value || '—'}
                                        </div>
                                        <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-primary transition-all duration-500 group-hover:w-full" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* 3. AMENITIES: uniform tile grid with spinning icons */}
                    <section className="bg-sidebar py-16 sm:py-20 lg:py-24">
                        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                            <div className="mb-10 text-center sm:mb-16">
                                <span className="text-xs font-bold tracking-[0.3em] text-sky-400 uppercase">
                                    Features
                                </span>
                                <h2 className="mt-3 font-serif text-3xl font-light text-white sm:text-4xl lg:text-5xl">
                                    Amenities & Facilities
                                </h2>
                                <p className="mx-auto mt-3 max-w-2xl text-sm text-white/50 sm:text-base">
                                    Thoughtfully designed features to enhance
                                    your living experience
                                </p>
                            </div>

                            {/* Uniform tile grid: every tile is the same size whatever the name's length
                                (fixed columns + fixed height, long names clamp to 2 lines). */}
                            <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                                {facilities.map((f, i) => {
                                    const Icon = getFacilityIcon(f.name);
                                    return (
                                        <li key={f.id}>
                                            <ScrollAnimation
                                                className="h-full"
                                                delay={Math.min(i, 12) * 0.03}
                                                yOffset={12}
                                            >
                                                <div
                                                    title={f.name}
                                                    className="group relative flex h-16 items-center gap-3 overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] px-3 transition-all duration-500 hover:-translate-y-1 hover:border-primary/40 hover:bg-white/[0.06] sm:h-20 sm:gap-4 sm:rounded-2xl sm:px-5"
                                                >
                                                    <div className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/5 transition-all duration-700 ease-in-out group-hover:rotate-[360deg] group-hover:bg-primary sm:h-11 sm:w-11 sm:rounded-xl">
                                                        <Icon className="h-4 w-4 text-primary-foreground transition-colors duration-500 group-hover:text-black sm:h-5 sm:w-5" />
                                                    </div>
                                                    <span className="relative z-10 line-clamp-2 min-w-0 text-xs leading-snug font-medium text-white/75 transition-colors group-hover:text-white sm:text-sm lg:text-base">
                                                        {f.name}
                                                    </span>
                                                    {/* Subtle background glow on hover */}
                                                    <div className="pointer-events-none absolute inset-0 bg-primary/5 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                                                </div>
                                            </ScrollAnimation>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    </section>

                    {/* 4. INTERNAL SPECIFICATIONS (50/50 SPLIT) */}
                    <section className="overflow-hidden border-t border-white/5 bg-black py-14 sm:py-20 lg:py-24">
                        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                            <div className="grid grid-cols-1 items-start gap-16 sm:gap-20 lg:grid-cols-2 lg:gap-24">
                                {/* Photo collage: desktop only (on phones it repeated the hero photos and pushed the specs ~1.5 screens down) */}
                                <div className="hidden h-fit pb-24 sm:pb-32 lg:sticky lg:top-24 lg:block lg:pb-40">
                                    <div className="relative flex flex-col gap-6 pr-4 sm:pr-8 lg:pr-12">
                                        <motion.div
                                            initial={{ x: -50, opacity: 0 }}
                                            whileInView={{ x: 0, opacity: 1 }}
                                            transition={{ duration: 1 }}
                                            className="relative z-10 aspect-4/5 overflow-hidden rounded-2xl border border-white/10 sm:rounded-3xl lg:rounded-4xl"
                                        >
                                            <img
                                                src={images[0] || primaryImage}
                                                className="h-full w-full object-cover"
                                                alt={projectDetails.name}
                                                loading="lazy"
                                            />
                                        </motion.div>
                                        <motion.div
                                            initial={{ x: 50, opacity: 0 }}
                                            whileInView={{ x: 0, opacity: 1 }}
                                            transition={{ duration: 1 }}
                                            className="absolute right-0 -bottom-20 z-20 aspect-3/4 w-[65%] rounded-2xl border-2 border-black shadow-2xl sm:-right-4 sm:-bottom-28 sm:w-[70%] sm:rounded-3xl lg:-right-12 lg:-bottom-40 lg:rounded-4xl"
                                        >
                                            <div className="h-full w-full overflow-hidden rounded-[calc(var(--radius-2xl)-2px)] sm:rounded-[calc(var(--radius-3xl)-2px)] lg:rounded-[calc(var(--radius-4xl)-2px)]">
                                                <img
                                                    src={
                                                        images[1] ||
                                                        images[0] ||
                                                        primaryImage
                                                    }
                                                    className="h-full w-full object-cover"
                                                    alt={`${projectDetails.name}, detail view`}
                                                    loading="lazy"
                                                />
                                            </div>
                                        </motion.div>
                                    </div>
                                </div>

                                <div>
                                    <h2 className="mb-8 font-serif text-3xl leading-tight font-light tracking-tight sm:mb-12 sm:text-5xl lg:mb-16 lg:text-6xl">
                                        Unit <br />
                                        <span className="text-sky-400 italic">
                                            Specifications
                                        </span>
                                    </h2>

                                    {/* Phones/tablets: Airbnb-style "unit at a glance": a summary line of the key
                                        rooms, then plain rows (icon + label, value on the right) with thin dividers. */}
                                    {(() => {
                                        const MOBILE_SPEC_ICONS: Record<
                                            string,
                                            typeof Bed
                                        > = {
                                            Bedroom: Bed,
                                            Bathroom: Bath,
                                            Balcony: Fence,
                                            Kitchen: CookingPot,
                                            'Living & Dining': Sofa,
                                            'Parking Slots': Car,
                                            'Garage No.': Warehouse,
                                            'Garage Size': Ruler,
                                            'Apartment Size': Ruler,
                                        };
                                        const SUMMARY: Record<
                                            string,
                                            [string, string]
                                        > = {
                                            Bedroom: ['bedroom', 'bedrooms'],
                                            Bathroom: ['bath', 'baths'],
                                            Balcony: ['balcony', 'balconies'],
                                        };
                                        const isCount = (v: unknown) =>
                                            /^\d+$/.test(String(v).trim());
                                        const summary = unitSpecs.filter(
                                            (spec) =>
                                                SUMMARY[spec.label] &&
                                                isCount(spec.value),
                                        );
                                        const rows = unitSpecs.filter(
                                            (spec) => !summary.includes(spec),
                                        );
                                        const displayValue = (v: unknown) => {
                                            const text = String(v).trim();
                                            if (/^yes$/i.test(text))
                                                return 'Included';
                                            if (/^no$/i.test(text))
                                                return 'Not included';
                                            return text;
                                        };
                                        const ease = [
                                            0.22, 1, 0.36, 1,
                                        ] as const;

                                        return (
                                            <div className="lg:hidden">
                                                {summary.length > 0 && (
                                                    <motion.p
                                                        initial="hidden"
                                                        whileInView="show"
                                                        viewport={{
                                                            once: true,
                                                            amount: 0.6,
                                                        }}
                                                        variants={{
                                                            hidden: {},
                                                            show: {
                                                                transition: {
                                                                    staggerChildren: 0.18,
                                                                },
                                                            },
                                                        }}
                                                        className="flex flex-wrap items-center gap-x-2 gap-y-2 text-lg text-white sm:text-xl"
                                                    >
                                                        {summary.map(
                                                            (spec, i) => {
                                                                const Icon =
                                                                    MOBILE_SPEC_ICONS[
                                                                        spec
                                                                            .label
                                                                    ] ??
                                                                    spec.icon;
                                                                const n =
                                                                    Number(
                                                                        spec.value,
                                                                    );
                                                                const [
                                                                    one,
                                                                    many,
                                                                ] =
                                                                    SUMMARY[
                                                                        spec
                                                                            .label
                                                                    ];
                                                                return (
                                                                    <motion.span
                                                                        key={
                                                                            spec.label
                                                                        }
                                                                        variants={{
                                                                            hidden: {
                                                                                opacity: 0,
                                                                                y: 8,
                                                                                filter: 'blur(6px)',
                                                                            },
                                                                            show: {
                                                                                opacity: 1,
                                                                                y: 0,
                                                                                filter: 'blur(0px)',
                                                                                transition:
                                                                                    {
                                                                                        duration: 0.5,
                                                                                        ease,
                                                                                    },
                                                                            },
                                                                        }}
                                                                        className="inline-flex items-center gap-2"
                                                                    >
                                                                        {i >
                                                                            0 && (
                                                                            <span
                                                                                className="text-white/30"
                                                                                aria-hidden
                                                                            >
                                                                                ·
                                                                            </span>
                                                                        )}
                                                                        <Icon className="h-5 w-5 text-sky-400" />
                                                                        <span>
                                                                            <span className="font-semibold">
                                                                                {
                                                                                    n
                                                                                }
                                                                            </span>{' '}
                                                                            <span className="text-white/70">
                                                                                {n ===
                                                                                1
                                                                                    ? one
                                                                                    : many}
                                                                            </span>
                                                                        </span>
                                                                    </motion.span>
                                                                );
                                                            },
                                                        )}
                                                    </motion.p>
                                                )}

                                                {rows.length > 0 && (
                                                    <motion.ul
                                                        initial="hidden"
                                                        whileInView="show"
                                                        viewport={{
                                                            once: true,
                                                            amount: 0.2,
                                                        }}
                                                        variants={{
                                                            hidden: {},
                                                            show: {
                                                                transition: {
                                                                    staggerChildren: 0.08,
                                                                    delayChildren:
                                                                        summary.length
                                                                            ? 0.35
                                                                            : 0,
                                                                },
                                                            },
                                                        }}
                                                        className={
                                                            summary.length > 0
                                                                ? 'mt-6 divide-y divide-white/10 border-t border-white/10'
                                                                : 'divide-y divide-white/10 border-t border-white/10'
                                                        }
                                                    >
                                                        {rows.map((spec) => {
                                                            const Icon =
                                                                MOBILE_SPEC_ICONS[
                                                                    spec.label
                                                                ] ?? spec.icon;
                                                            const value =
                                                                displayValue(
                                                                    spec.value,
                                                                );
                                                            const muted =
                                                                value ===
                                                                'Not included';
                                                            return (
                                                                <motion.li
                                                                    key={
                                                                        spec.label
                                                                    }
                                                                    variants={{
                                                                        hidden: {
                                                                            opacity: 0,
                                                                            x: -20,
                                                                        },
                                                                        show: {
                                                                            opacity: 1,
                                                                            x: 0,
                                                                            transition:
                                                                                {
                                                                                    duration: 0.5,
                                                                                    ease,
                                                                                },
                                                                        },
                                                                    }}
                                                                    className={`flex justify-between gap-4 py-4 ${spec.full ? 'items-start' : 'items-center'}`}
                                                                >
                                                                    <span className="flex shrink-0 items-center gap-3 text-base text-white/85">
                                                                        <Icon className="h-5 w-5 shrink-0 text-white/60" />
                                                                        <span className="truncate">
                                                                            {
                                                                                spec.label
                                                                            }
                                                                        </span>
                                                                    </span>
                                                                    <span
                                                                        className={
                                                                            muted
                                                                                ? 'min-w-0 text-right text-sm [overflow-wrap:anywhere] text-white/40'
                                                                                : 'min-w-0 text-right text-sm font-semibold [overflow-wrap:anywhere] text-white'
                                                                        }
                                                                    >
                                                                        {value}
                                                                    </span>
                                                                </motion.li>
                                                            );
                                                        })}
                                                    </motion.ul>
                                                )}
                                            </div>
                                        );
                                    })()}

                                    {/* Desktop: original numbered list */}
                                    <div className="hidden divide-y divide-white/10 lg:block">
                                        {unitSpecs.map((spec, i) => (
                                            <ScrollAnimation key={i}>
                                                <div className="group relative flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-4 sm:flex-nowrap sm:py-5">
                                                    <div className="flex shrink-0 items-center gap-3 sm:gap-6 lg:gap-8">
                                                        <div className="flex flex-shrink-0 flex-col items-start gap-1">
                                                            <span className="font-mono text-[10px] text-sky-400">
                                                                0{i + 1}
                                                            </span>
                                                            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/5 bg-primary/10 transition-colors duration-500 group-hover:bg-primary/10 sm:h-10 sm:w-10 sm:bg-primary/10">
                                                                <spec.icon className="h-4 w-4 text-sky-400 transition-all duration-500 group-hover:text-sky-400 sm:h-5 sm:w-5" />
                                                            </div>
                                                        </div>
                                                        <h3 className="text-base leading-snug font-light whitespace-nowrap text-white transition-colors group-hover:text-white sm:text-lg lg:text-xl">
                                                            {spec.label}
                                                        </h3>
                                                    </div>
                                                    <span
                                                        className="min-w-0 flex-1 basis-full text-right text-base leading-snug font-light tracking-tight [overflow-wrap:anywhere] transition-colors group-hover:text-primary sm:basis-auto sm:text-lg lg:text-xl"
                                                        style={
                                                            spec.full
                                                                ? undefined
                                                                : {
                                                                      display:
                                                                          '-webkit-box',
                                                                      WebkitLineClamp: 2,
                                                                      WebkitBoxOrient:
                                                                          'vertical',
                                                                      overflow:
                                                                          'hidden',
                                                                  }
                                                        }
                                                        title={String(
                                                            spec.value,
                                                        )}
                                                    >
                                                        {spec.value}
                                                    </span>
                                                </div>
                                            </ScrollAnimation>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* 5. THE DRASTIC GALLERY (REDUCED HEIGHT & FLOATING ARROWS) */}
                    <section className="overflow-hidden bg-[#050505] py-20">
                        <div className="container mx-auto mb-10 max-w-7xl px-4 sm:px-6 lg:px-8">
                            <span className="text-[10px] font-bold tracking-[0.5em] text-sky-400 uppercase">
                                Visual Portfolio
                            </span>
                            <h2 className="mt-2 font-serif text-3xl font-light text-white italic sm:text-4xl">
                                Gallery
                            </h2>
                        </div>

                        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                            <div className="group relative">
                                {/* FLOATING ARROWS */}
                                <button
                                    onClick={() =>
                                        gallerySwiperRef.current?.slidePrev()
                                    }
                                    className="group/btn absolute top-1/2 left-4 z-40 flex h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/50 text-white opacity-0 backdrop-blur-md transition-all duration-300 group-hover:opacity-100 hover:border-primary/50 hover:bg-primary hover:text-black"
                                    aria-label="Previous slide"
                                >
                                    <ChevronLeft className="h-6 w-6 transition-transform duration-300 group-hover/btn:scale-110" />
                                </button>
                                <button
                                    onClick={() =>
                                        gallerySwiperRef.current?.slideNext()
                                    }
                                    className="group/btn absolute top-1/2 right-4 z-40 flex h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/50 text-white opacity-0 backdrop-blur-md transition-all duration-300 group-hover:opacity-100 hover:border-primary/50 hover:bg-primary hover:text-black"
                                    aria-label="Next slide"
                                >
                                    <ChevronRight className="h-6 w-6 transition-transform duration-300 group-hover/btn:scale-110" />
                                </button>

                                <Swiper
                                    modules={[Autoplay, Keyboard, A11y]}
                                    onSwiper={(swiper) => {
                                        gallerySwiperRef.current = swiper;
                                    }}
                                    onSlideChange={(swiper) =>
                                        setCurrentIndex(swiper.realIndex)
                                    }
                                    slidesPerView={1.15}
                                    spaceBetween={16}
                                    centeredSlides={false}
                                    grabCursor
                                    loop={images.length > 1}
                                    keyboard={{
                                        enabled: true,
                                        onlyInViewport: true,
                                    }}
                                    autoplay={
                                        images.length > 1
                                            ? {
                                                  delay: 5000,
                                                  disableOnInteraction: false,
                                                  pauseOnMouseEnter: true,
                                              }
                                            : false
                                    }
                                    breakpoints={{
                                        640: {
                                            slidesPerView: 1.6,
                                            spaceBetween: 24,
                                        },
                                        1024: {
                                            slidesPerView: 2.2,
                                            spaceBetween: 24,
                                        },
                                    }}
                                    className="max-h-screen px-4 pb-6"
                                >
                                    {images.map((img, i) => (
                                        <SwiperSlide key={i} className="h-auto">
                                            <motion.button
                                                type="button"
                                                onClick={() =>
                                                    openLightboxAt(i)
                                                }
                                                initial={{
                                                    opacity: 0,
                                                    scale: 0.95,
                                                }}
                                                whileInView={{
                                                    opacity: 1,
                                                    scale: 1,
                                                }}
                                                viewport={{
                                                    once: true,
                                                    margin: '-100px',
                                                }}
                                                transition={{
                                                    duration: 0.5,
                                                    delay: i * 0.05,
                                                }}
                                                className="group/slide relative block h-full w-full cursor-zoom-in overflow-hidden rounded-2xl border border-white/10 bg-white/5 text-left transition-all duration-300 hover:border-primary/30"
                                            >
                                                <img
                                                    src={img}
                                                    className="aspect-4/3 h-full w-full object-cover"
                                                    alt={`${projectDetails.name}, photo ${i + 1}`}
                                                    loading="lazy"
                                                    draggable={false}
                                                />
                                                {/* Subtle gradient overlay */}
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent transition-opacity duration-300 group-hover/slide:from-black/30" />
                                                <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-300 group-hover/slide:opacity-100">
                                                    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/50 backdrop-blur-md">
                                                        <Expand className="h-5 w-5 text-white" />
                                                    </span>
                                                </div>
                                                <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3 py-1.5 backdrop-blur-md transition-all duration-300 group-hover/slide:border-primary/30 group-hover/slide:bg-black/50 sm:bottom-6 sm:left-6">
                                                    <span className="text-[10px] font-medium tracking-wider text-white/70 uppercase transition-colors duration-300 group-hover/slide:text-primary/80">
                                                        {String(i + 1).padStart(
                                                            2,
                                                            '0',
                                                        )}{' '}
                                                        /{' '}
                                                        {String(
                                                            totalImages,
                                                        ).padStart(2, '0')}
                                                    </span>
                                                </div>
                                            </motion.button>
                                        </SwiperSlide>
                                    ))}
                                </Swiper>
                            </div>
                        </div>

                        <Lightbox
                            open={lightboxOpen}
                            close={() => setLightboxOpen(false)}
                            index={lightboxIndex}
                            slides={images.map((img) => ({
                                src: img,
                                alt: projectDetails.name,
                            }))}
                            plugins={
                                isImmersiveFullscreen
                                    ? [Zoom, Fullscreen, Counter]
                                    : [Zoom, Fullscreen, Counter, Thumbnails]
                            }
                            animation={{ swipe: 250 }}
                            controller={{
                                closeOnPullDown: true,
                                closeOnBackdropClick: true,
                            }}
                            carousel={{
                                finite: images.length <= 1,
                                padding: 0,
                                imageFit: 'contain',
                                // YARL caps an image's rendered size to its native pixel
                                // resolution by default (anti-upscale guard) — that leaves
                                // large empty bars around any image smaller than the
                                // screen. Force it to always fill the slide box on at
                                // least one axis, upscaling if needed, like a native
                                // media viewer.
                                imageProps: {
                                    style: {
                                        width: '100%',
                                        height: '100%',
                                        maxWidth: '100%',
                                        maxHeight: '100%',
                                        objectFit: 'contain',
                                    },
                                },
                            }}
                            zoom={{ maxZoomPixelRatio: 3, scrollToZoom: true }}
                            on={{
                                enterFullscreen: () =>
                                    setIsImmersiveFullscreen(true),
                                exitFullscreen: () =>
                                    setIsImmersiveFullscreen(false),
                            }}
                            styles={{
                                container: {
                                    backgroundColor: 'rgba(0, 0, 0, 0.95)',
                                },
                            }}
                        />

                        <div className="container mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
                            <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/5">
                                <motion.div
                                    className="absolute top-0 left-0 h-full bg-gradient-to-r from-primary via-primary to-sky-400"
                                    animate={{ width: `${progress}%` }}
                                    transition={{
                                        type: 'spring',
                                        stiffness: 300,
                                        damping: 30,
                                    }}
                                    style={{
                                        boxShadow:
                                            '0 0 20px rgba(6, 182, 212, 0.5)',
                                    }}
                                />
                            </div>
                        </div>
                    </section>

                    {/* 6. MEDIA: Contained Cinematic Tour */}
                    <section className="border-t border-white/5 bg-black py-16 sm:py-20 lg:py-24">
                        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                            {/* Section Title - Above the Video */}
                            <div className="mb-8 sm:mb-12">
                                <span className="mb-3 block text-[10px] font-bold tracking-[0.5em] text-sky-400 uppercase">
                                    Cinematic Experience
                                </span>
                                <h2 className="font-serif text-3xl font-light tracking-tighter text-white italic sm:text-5xl md:text-6xl">
                                    Virtual{' '}
                                    <span className="inline-block font-sans text-2xl font-bold tracking-widest text-sky-400/80 uppercase not-italic sm:ml-2 sm:text-4xl md:text-5xl">
                                        Walkthrough
                                    </span>
                                </h2>
                            </div>

                            {/* Contained Video Wrapper */}
                            <div className="relative mx-auto">
                                <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 shadow-2xl sm:rounded-[2rem] md:rounded-[3rem]">
                                    {projectDetails.details
                                        ?.youtube_video_id ? (
                                        <iframe
                                            className="aspect-video h-auto min-h-[220px] w-full sm:min-h-[360px] lg:h-[75dvh]"
                                            src={`https://www.youtube.com/embed/${projectDetails.details.youtube_video_id}?rel=0&modestbranding=1`}
                                            title="Property Video Tour"
                                            allowFullScreen
                                        />
                                    ) : (
                                        <div className="flex h-56 w-full flex-col items-center justify-center sm:h-80 lg:h-96">
                                            <Video className="mb-4 h-10 w-10 text-white/10 sm:h-12 sm:w-12" />
                                            <span className="text-[10px] tracking-[0.4em] text-white/20 uppercase">
                                                Visuals in Production
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Aesthetic accent behind the video */}
                                <div className="absolute -inset-4 -z-10 rounded-full bg-primary/5 opacity-50 blur-3xl" />
                            </div>
                        </div>
                    </section>

                    {/* 7. LOCATION: Accessible Neighborhood Map */}
                    <section className="bg-[#0a0a0a] py-16 sm:py-20 lg:py-24">
                        <div className="container mx-auto mb-8 max-w-7xl px-4 sm:mb-12 sm:px-6 lg:px-8">
                            <div className="flex flex-col justify-between gap-4 border-l-2 border-primary pl-4 sm:pl-8 md:flex-row md:items-end">
                                <div>
                                    <span className="text-[10px] font-bold tracking-[0.3em] text-sky-400 uppercase sm:tracking-[0.5em]">
                                        Strategic Context
                                    </span>
                                    <h2 className="mt-2 font-serif text-3xl font-light tracking-tight text-white sm:text-4xl lg:text-5xl">
                                        The{' '}
                                        <span className="text-sky-400 italic">
                                            Neighborhood
                                        </span>
                                    </h2>
                                </div>
                                <div className="flex items-center gap-3 pb-1 font-mono text-[10px] tracking-[0.3em] text-white/40 uppercase">
                                    <MapPin className="h-4 w-4 flex-shrink-0 text-sky-400/60" />
                                    <span className="truncate">
                                        {projectDetails.address}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Map Container - Enhanced Visual Design */}
                        {projectDetails.google_map_url && (
                            <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                                <div className="group relative">
                                    <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-cyan-500/20 via-sky-500/10 to-cyan-500/20 opacity-0 blur-xl transition-opacity duration-500 group-hover:opacity-100" />
                                    <div className="relative h-[45vh] w-full overflow-hidden rounded-2xl border border-white/10 bg-black/40 shadow-2xl transition-all duration-500 group-hover:border-primary/30 sm:h-[55vh] lg:h-[65vh]">
                                        <div className="h-full w-full contrast-[1.1] grayscale invert-[0.05] transition-all duration-1000 ease-in-out group-hover:grayscale-0 group-hover:invert-[0.02]">
                                            <MapComponent
                                                width="100%"
                                                height="100%"
                                                src={
                                                    projectDetails.google_map_url
                                                }
                                            />
                                        </div>

                                        {/* Subtle top-left fade for depth */}
                                        <div className="pointer-events-none absolute top-0 left-0 h-1/3 w-1/3 rounded-full bg-gradient-to-br from-black/20 to-transparent blur-2xl" />
                                    </div>
                                </div>
                            </div>
                        )}
                    </section>

                    <SurroundingsSection
                        project={projectDetails}
                        containerClassName="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
                    />
                </div>
            </AppLayout>
        </>
    );
};

export default PropertyDetail;

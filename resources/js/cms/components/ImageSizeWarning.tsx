import { useState } from 'react';

/** A recommended size for an upload slot; its ratio is width / height. */
interface Shape {
    name: string;
    width: number;
    height: number;
}

export interface ImageSpec {
    /** Accepted shapes (most slots have one; some allow landscape or portrait). */
    shapes: Shape[];
    /**
     * How the site shows the image: `cover` fills its frame and crops what
     * doesn't fit; `blur` shows the whole image with blurred bands around it.
     */
    fit: 'cover' | 'blur';
    /** Where it appears, e.g. "on property cards". */
    where: string;
}

/**
 * The recommended size of every CMS image upload, matching the hint text next
 * to each uploader and how the public site displays the image.
 */
export const IMAGE_SPECS = {
    propertyGallery: {
        shapes: [{ name: '16:9', width: 1920, height: 1080 }],
        fit: 'blur',
        where: "in the property page's main photo",
    },
    propertyThumbnail: {
        shapes: [{ name: '3:4 portrait', width: 1200, height: 1600 }],
        fit: 'cover',
        where: 'on property cards',
    },
    carousel: {
        shapes: [
            { name: '16:9', width: 1920, height: 1080 },
            { name: '21:9', width: 2560, height: 1080 },
        ],
        fit: 'cover',
        where: 'in the home page banner',
    },
    media: {
        shapes: [{ name: '1.91:1', width: 1200, height: 630 }],
        fit: 'cover',
        where: 'on the media coverage cards',
    },
    gallery: {
        shapes: [
            { name: '16:9 landscape', width: 1920, height: 1080 },
            { name: '4:5 portrait', width: 1080, height: 1350 },
        ],
        fit: 'cover',
        where: 'in the gallery grid (the full-size view shows it whole)',
    },
    popup: {
        shapes: [
            { name: '1:1 square', width: 800, height: 800 },
            { name: '3:4 portrait', width: 600, height: 800 },
        ],
        fit: 'cover',
        where: 'in the pop-up',
    },
    aboutHero: {
        shapes: [{ name: '16:9', width: 1920, height: 1080 }],
        fit: 'cover',
        where: 'as the About page background',
    },
    aboutStory: {
        shapes: [{ name: '6:5', width: 1200, height: 1000 }],
        fit: 'cover',
        where: 'in the About page "Our Story" section',
    },
    mdPhoto: {
        shapes: [{ name: '4:5 portrait', width: 1080, height: 1350 }],
        fit: 'cover',
        where: "in the About page's Managing Director section",
    },
    careerHero: {
        shapes: [{ name: '16:9', width: 1920, height: 1080 }],
        fit: 'cover',
        where: 'as the Career page background',
    },
    testimonial: {
        shapes: [{ name: '1:1 square', width: 400, height: 400 }],
        fit: 'cover',
        where: 'in the round testimonial photo',
    },
} satisfies Record<string, ImageSpec>;

/** "Recommended 1920 × 1080 px (16:9)" text for an uploader's hint line. */
export const recommendedText = (spec: ImageSpec) =>
    'Recommended ' +
    spec.shapes
        .map((s) => `${s.width} × ${s.height} px (${s.name})`)
        .join(' or ');

/** Shape tolerance: 1920 × 1088 still counts as 16:9. */
const RATIO_TOLERANCE = 0.03;
/** Size tolerance, so 1910 × 1075 doesn't count as "smaller than recommended". */
const SIZE_TOLERANCE = 0.02;

const readSize = (file: File) =>
    new Promise<{ width: number; height: number } | null>((resolve) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            resolve({ width: img.naturalWidth, height: img.naturalHeight });
            URL.revokeObjectURL(url);
        };
        img.onerror = () => {
            resolve(null);
            URL.revokeObjectURL(url);
        };
        img.src = url;
    });

/** The problems with one image for a slot, as a sentence; null when it fits. */
const describe = (
    fileName: string,
    width: number,
    height: number,
    spec: ImageSpec,
): string | null => {
    const ratio = width / height;
    // Compare against the accepted shape closest to the image's own.
    const shape = spec.shapes.reduce((best, s) =>
        Math.abs(s.width / s.height - ratio) <
        Math.abs(best.width / best.height - ratio)
            ? s
            : best,
    );
    const target = shape.width / shape.height;
    const wrongShape = Math.abs(ratio - target) / target > RATIO_TOLERANCE;
    const tooSmall =
        width < shape.width * (1 - SIZE_TOLERANCE) ||
        height < shape.height * (1 - SIZE_TOLERANCE);

    if (!wrongShape && !tooSmall) return null;

    const effects: string[] = [];
    if (wrongShape) {
        const wider = ratio > target;
        effects.push(
            spec.fit === 'blur'
                ? `${spec.where} it will show with blurred bands ${wider ? 'above and below it' : 'at the sides'}`
                : `${spec.where} its ${wider ? 'left and right' : 'top and bottom'} edges will be cropped to fill the frame`,
        );
    }
    if (tooSmall) {
        effects.push(
            `${wrongShape ? 'it' : spec.where + ' it'} may look soft because it is smaller than recommended`,
        );
    }
    const sentence = effects.join(', and ');

    return (
        `${fileName} is ${width} × ${height} (ratio ${ratio.toFixed(2)}). ` +
        `${recommendedText(spec)}. ` +
        sentence.charAt(0).toUpperCase() +
        sentence.slice(1) +
        '.'
    );
};

/**
 * Checks picked images against a slot's recommended size. Warns only; the
 * upload itself is never blocked. `check()` replaces the previous warnings.
 */
export function useImageSizeCheck(spec: ImageSpec) {
    const [warnings, setWarnings] = useState<string[]>([]);

    const check = async (files: File[] | File | null | undefined) => {
        const list = !files ? [] : Array.isArray(files) ? files : [files];
        const results = await Promise.all(
            list.map(async (file) => {
                const size = await readSize(file);
                return size
                    ? describe(file.name, size.width, size.height, spec)
                    : null;
            }),
        );
        setWarnings(results.filter((w): w is string => w !== null));
    };

    return { warnings, check, clear: () => setWarnings([]) };
}

/** Amber notice listing each image that doesn't match its slot. */
export function ImageSizeWarning({ warnings }: { warnings: string[] }) {
    if (warnings.length === 0) return null;

    return (
        <div className="image-size-warning" role="status">
            {warnings.map((w, i) => (
                <p key={i}>⚠️ {w}</p>
            ))}
            <p className="image-size-warning-note">
                You can still upload it; this is only a recommendation.
            </p>
        </div>
    );
}

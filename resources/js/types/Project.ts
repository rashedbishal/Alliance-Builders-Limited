import type { Location } from './Location';
interface Tag {
    id: number;
    name: string;
    slug: string;
    description?: string;
}

interface Details {
    id: number;
    apartment_size: string | null;
    bedroom: string | null;
    bathroom: string | null;
    balcony: string | null;
    kitchen: string | null;
    living_dining: string | null;
    parking: string | null;
    garage_no: string | null;
    garage_size: string | null;
    apartment_direction: string | null;
    // Hotels & Resorts only.
    rooms?: string | null;
    star_rating?: number | null;
    youtube_video_id: string | null;
}

export interface Facility {
    id: number;
    name: string;
}

interface ProjectImages
{
    id: number;
    image: string;
}

export interface Project
{
    id: number;
    name: string;
    address: string | null;
    google_map_url: string | null;
    floors: string | null;
    size: string | null;
    description: string | null;
    surroundings: string | null;
    price: number | null;
    // Free text, shown as typed ("2027", "Mar 2027", "06 Mar 2027").
    construction_start_date: string | null;
    handover_date: string | null;
    isFeatured: boolean;
    project_id: string;
    location: Location;
    project_type?: { id: number; name: string } | null;
    // Backend returns `tags` (not `tag`) via `with('tags')`.
    tags?: Tag[] | null;
    // Kept for backward compatibility with older pages (if any).
    tag?: Tag[] | null;
    details?: Details | null;
    facilities?: Facility[] | null;
    project_images?: ProjectImages[] | null;
}
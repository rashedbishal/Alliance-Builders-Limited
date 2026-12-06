// Project types are matched by name, not id: ids differ between environments
// (same rule as ProjectType::isHotel() / storageFolder() on the server).

/** The "Hotels & Resorts" type, which uses hotel fields instead of apartment details. */
export const isHotelType = (name?: string | null) =>
    !!name && name.toLowerCase().includes('hotel');

/** The "Handover" type: the project is complete ("Ready to Move"). */
export const isHandoverType = (name?: string | null) =>
    !!name && name.toLowerCase().includes('handover');

export const STAR_RATINGS = [1, 2, 3, 4, 5] as const;

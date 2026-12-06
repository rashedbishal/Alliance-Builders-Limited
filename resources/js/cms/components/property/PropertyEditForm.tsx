import { useForm } from '@inertiajs/react';
import { useState, useRef, useEffect } from 'react';
import { route } from 'ziggy-js';
import { FieldLabel } from '@/cms/components/FieldLabel';
import { IMAGE_SPECS, ImageSizeWarning, useImageSizeCheck } from '@/cms/components/ImageSizeWarning';
import { EditItemMissing } from '@/cms/components/ManageList';
import type { ProjectType, Location, Facility, Tag, Project } from '@/cms/types/cms';
import { useFieldLimits } from '@/hooks/useFieldLimits';
import { isHotelType, STAR_RATINGS } from '@/lib/projectType';

const isWebp = (file: File) =>
    file.type === 'image/webp' ||
    file.name.toLowerCase().endsWith('.webp');

const MAX_FLOORS = 99;

// Clamps to [0, MAX_FLOORS] while allowing the field to be cleared.
const clampFloors = (value: string) => {
    if (value === '') return value;
    const n = Number(value);
    if (Number.isNaN(n)) return value;
    return String(Math.min(Math.max(n, 0), MAX_FLOORS));
};

// Accepts a raw 11-char video ID as-is, or extracts it if a full YouTube
// URL (watch/embed/youtu.be) is pasted instead.
const extractYoutubeId = (value: string) => {
    const trimmed = value.trim();
    const match = trimmed.match(
        /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
    );
    return match ? match[1] : trimmed;
};

const APARTMENT_DIRECTIONS = [
  'North', 'North-East', 'East', 'South-East',
  'South', 'South-West', 'West', 'North-West',
];
// Size, apartment size, garage size, bedroom and bathroom are free text (length limit: FieldLimits 'property.detail').

// Floors are "G+12" for apartment projects (the form holds just "12") and free text for hotels.
// Switching to a hotel keeps the number as typed; switching back keeps it only if it is still a 0-99 number.
const convertFloors = (floors: string, toHotel: boolean) => {
  if (toHotel) return floors;
  const n = floors.trim().replace(/^G\+/i, '');
  return /^\d{1,2}$/.test(n) ? n : '';
};

const DATE_PLACEHOLDER = 'e.g. 2027, Mar 2027 or 06 Mar 2027';

const FieldError = ({ message }: { message?: string }) => {
  if (!message) return null;
  return (
    <p style={{ color: '#FF8080', fontSize: '0.75rem', marginTop: 5 }}>
      {message}
    </p>
  );
};

interface Props {
  /** DB id of the project to edit; its data is loaded on mount. */
  projectId: number;
  types: ProjectType[];
  locations: Location[];
  facilities: Facility[];
  tags: Tag[];
  /** Called after a successful save (the parent remounts the form to reload the saved data). */
  onSaved: () => void;
  onBack: () => void;
}

export default function PropertyEditForm({ projectId, types, locations, facilities, tags, onSaved, onBack }: Props) {
    const limits = useFieldLimits();
    const thumbCheck = useImageSizeCheck(IMAGE_SPECS.propertyThumbnail);
    const galleryCheck = useImageSizeCheck(IMAGE_SPECS.propertyGallery);
  const [loadingData, setLoadingData] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const { data, setData, post, transform, processing, errors, setError, clearErrors } = useForm({
    project_id_db: '',
    name: '', address: '', google_map_url: '', price: '',
    size: '', floors: '', construction_start_date: '', handover_date: '',
    isFeatured: false as boolean, description: '', surroundings: '',
    project_type_id: '', location_id: '', project_id: '',
    apartment_size: '', bedroom: '', bathroom: '', balcony: '',
    kitchen: '', living_dining: '', parking: '',
    garage_no: '', garage_size: '', apartment_direction: '', youtube_video_id: '',
    rooms: '', star_rating: '',
    facilities: [] as number[],
    tags: [] as number[],
    thumbnail: null as File | null,
    project_images: [] as File[],
  });

    const [thumbPreview, setThumbPreview] = useState<string | null>(null);
    const [existingThumb, setExistingThumb] = useState<string | null>(null);
    const [projectImagePreviews, setProjectImagePreviews] = useState<string[]>([]);
    const [existingImages, setExistingImages] = useState<{ id: number; image: string; url: string }[]>([]);
    const [deletingImageIds, setDeletingImageIds] = useState<Set<number>>(new Set());
      const thumbRef = useRef<HTMLInputElement>(null);
      const imagesRef = useRef<HTMLInputElement>(null);

  const typeName = (id: string) => types.find((t) => String(t.id) === id)?.name;
  const isHotel = isHotelType(typeName(data.project_type_id));

  const changeType = (id: string) => {
    const toHotel = isHotelType(typeName(id));
    setData((prev) => ({
      ...prev,
      project_type_id: id,
      floors: toHotel === isHotel ? prev.floors : convertFloors(prev.floors, toHotel),
    }));
  };

  const fetchProjectData = async (id: number) => {
    setLoaded(false);
    setNotFound(false);
    setLoadingData(true);
    try {
      const res = await fetch(route('property-data', id));
      // The endpoint answers with an empty body when the id doesn't exist.
      const text = await res.text();
      const project: Project | null = text ? JSON.parse(text) : null;
      if (!project) {
        setNotFound(true);
        return;
      }
      setData({
        project_id_db: String(project.id),
        name: project.name ?? '',
        address: project.address ?? '',
        google_map_url: project.google_map_url ?? '',
        price: String(project.price ?? ''),
        size: project.size ?? '',
        // Hotels keep floors as typed; other projects edit just the number of "G+12".
        floors: isHotelType(typeName(String(project.project_type_id ?? '')))
          ? (project.floors ?? '')
          : clampFloors((project.floors ?? '').replace(/^G\+/i, '')),
        construction_start_date: project.construction_start_date ?? '',
        handover_date: project.handover_date ?? '',
        isFeatured: !!project.isFeatured,
        description: project.description ?? '',
        surroundings: project.surroundings ?? '',
        project_type_id: String(project.project_type_id ?? ''),
        location_id: String(project.location_id ?? ''),
        project_id: project.project_id ?? '',
        apartment_size: project.details?.apartment_size ?? '',
        bedroom: project.details?.bedroom ?? '',
        bathroom: project.details?.bathroom ?? '',
        balcony: project.details?.balcony ?? '',
        kitchen: project.details?.kitchen ?? '',
        living_dining: project.details?.living_dining ?? '',
        parking: project.details?.parking ?? '',
        garage_no: project.details?.garage_no ?? '',
        garage_size: project.details?.garage_size ?? '',
        apartment_direction: project.details?.apartment_direction ?? '',
        rooms: project.details?.rooms ?? '',
        star_rating: project.details?.star_rating ? String(project.details.star_rating) : '',
        youtube_video_id: project.details?.youtube_video_id ?? '',
        facilities: (project.facilities ?? []).map(f => f.id),
        tags: (project.tags ?? []).map(t => t.id),
        thumbnail: null,
        project_images: [],
      });
        if (project.image?.path) setExistingThumb(`${project.image.path}`);
        else setExistingThumb(null);

        const imgs = (project.project_images ?? []).map((img) => ({
            id: img.id,
            image: img.image,
            url: `/${img.image}`,
        }));
        setExistingImages(imgs);

        setThumbPreview(null);
        setProjectImagePreviews([]);
        setLoaded(true);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    fetchProjectData(projectId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const toggleFacility = (id: number) => {
    setData('facilities', data.facilities.includes(id)
      ? data.facilities.filter(f => f !== id)
      : [...data.facilities, id]);
  };

  const toggleTag = (id: number) => {
    setData('tags', data.tags.includes(id)
      ? data.tags.filter(t => t !== id)
      : [...data.tags, id]);
  };

    const getXsrfToken = () => {
        const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
        return match ? decodeURIComponent(match[1]) : '';
    };

    const deleteExistingImage = async (imageId: number) => {
        if (!confirm('Delete this image? This cannot be undone.')) return;
        setDeletingImageIds((prev) => new Set(prev).add(imageId));
        try {
            const res = await fetch(route('destroy-property-image'), {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    'X-XSRF-TOKEN': getXsrfToken(),
                    'X-Requested-With': 'XMLHttpRequest',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ image_id: imageId }),
            });
            const result = await res.json();
            if (result.success) {
                setExistingImages((prev) =>
                    prev.filter((img) => img.id !== imageId),
                );
            } else {
                alert(
                    'Failed to delete: ' + (result.message ?? 'Unknown error'),
                );
            }
        } catch(err) {
            console.log('DELETE ERROR:', err);
            alert('Failed to delete image: ' + err);
        } finally {
            setDeletingImageIds((prev) => {
                const s = new Set(prev);
                s.delete(imageId);
                return s;
            });
        }
    };

  const handleThumb = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isWebp(file)) {
        thumbCheck.clear();
        setError('thumbnail', 'Only WEBP images are allowed.');
        e.target.value = '';
        return;
    }

    if (file.size > 300 * 1024) {
        const fileSizeKb = Math.round(file.size / 1024);
        thumbCheck.clear();
        setError('thumbnail', `File size is ${fileSizeKb}KB. Maximum allowed thumbnail size is 300KB (aim for < 150KB).`);
        e.target.value = '';
        return;
    }

    clearErrors('thumbnail');
    setData('thumbnail', file);
    setThumbPreview(URL.createObjectURL(file));
    thumbCheck.check(file);
  };

  const handleProjectImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const rejected = files.some(f => !isWebp(f));

    if (rejected) {
        galleryCheck.clear();
        setError('project_images', 'Only WEBP images are allowed.');
        e.target.value = '';
        return;
    }

    const overSized = files.find(f => f.size > 2048 * 1024);
    if (overSized) {
        galleryCheck.clear();
        setError('project_images', 'One or more images exceed the 2048KB limit. Please compress project gallery WEBP images.');
        e.target.value = '';
        return;
    }

    clearErrors('project_images');
    setData('project_images', files);
    setProjectImagePreviews(files.map(f => URL.createObjectURL(f)));
    galleryCheck.check(files);
  };

  const removeProjectImage = (index: number) => {
    URL.revokeObjectURL(projectImagePreviews[index]);
    galleryCheck.check(data.project_images.filter((_, i) => i !== index));
    setData('project_images', data.project_images.filter((_, i) => i !== index));
    setProjectImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        transform((data) => ({
            ...data,
            floors: isHotel ? data.floors.trim() : data.floors ? `G+${data.floors}` : '',
        }));

        post(route('update-property'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: (page) => {
                // Stay on the form; the parent remounts it so it reloads the saved data.
                if (!page.props.flash?.error) {
                    onSaved();
                }
            },
        });
    };

  if (notFound) {
      return <EditItemMissing noun="property" onBack={onBack} />;
  }

  return (
      <>
          {loadingData && (
              <p
                  style={{
                      fontSize: '0.8rem',
                      color: 'var(--muted)',
                      marginBottom: 16,
                  }}
              >
                  ⏳ Loading project data...
              </p>
          )}

          {loaded && (
              <form onSubmit={handleSubmit}>
                  {/* Basic Info */}
                  <div className="section-card">
                      <div className="section-title">
                          <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                          >
                              <path d="M3 21h18M9 21V9l3-6 3 6v12M5 21V12l-2-2M19 21V12l2-2" />
                          </svg>
                          Basic Information
                      </div>

                      <div className="form-row cols-2">
                          <div className="form-group">
                              <FieldLabel value={data.name} max={limits['property.name']}>
                                  Project Name{' '}
                                  <span style={{ color: '#FF8080' }}>*</span>
                              </FieldLabel>
                              <input
                                  maxLength={limits['property.name']}
                                  type="text"
                                  value={data.name}
                                  onChange={(e) =>
                                      setData('name', e.target.value)
                                  }
                              />
                              {errors.name && (
                                  <p
                                      style={{
                                          color: '#FF8080',
                                          fontSize: '0.75rem',
                                          marginTop: 5,
                                      }}
                                  >
                                      {errors.name}
                                  </p>
                              )}
                          </div>
                          <div className="form-group">
                              <FieldLabel value={data.project_id} max={limits['property.project_id']}>
                                  Project ID{' '}
                                  <span style={{ color: '#FF8080' }}>*</span>
                              </FieldLabel>
                              <input
                                  maxLength={limits['property.project_id']}
                                  type="text"
                                  value={data.project_id}
                                  onChange={(e) =>
                                      setData('project_id', e.target.value)
                                  }
                              />
                              {errors.project_id && (
                                  <p
                                      style={{
                                          color: '#FF8080',
                                          fontSize: '0.75rem',
                                          marginTop: 5,
                                      }}
                                  >
                                      {errors.project_id}
                                  </p>
                              )}
                          </div>
                      </div>

                      <div className="form-row cols-2">
                          <div className="form-group">
                              <label>Project Type</label>
                              <select
                                  value={data.project_type_id}
                                  onChange={(e) => changeType(e.target.value)}
                                  className="h-10"
                              >
                                  <option value="" disabled>
                                      Select type
                                  </option>
                                  {types.map((t) => (
                                      <option key={t.id} value={t.id}>
                                          {t.name}
                                      </option>
                                  ))}
                              </select>
                          </div>
                          <div className="form-group">
                              <label>Location</label>
                              <select
                                  value={data.location_id}
                                  onChange={(e) =>
                                      setData('location_id', e.target.value)
                                  }
                                  className="h-10"
                              >
                                  <option value="" disabled>
                                      Select location
                                  </option>
                                  {locations.map((l) => (
                                      <option key={l.id} value={l.id}>
                                          {l.name}
                                      </option>
                                  ))}
                              </select>
                          </div>
                      </div>

                      <div className="form-group">
                          <FieldLabel value={data.address} max={limits['property.address']}>Address</FieldLabel>
                          <input
                              maxLength={limits['property.address']}
                              type="text"
                              value={data.address}
                              onChange={(e) =>
                                  setData('address', e.target.value)
                              }
                          />
                      </div>

                      <div className="form-row cols-4">
                          <div className="form-group">
                              <label>Price (BDT)</label>
                              <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  inputMode="numeric"
                                  value={data.price}
                                  onChange={(e) =>
                                      setData('price', e.target.value)
                                  }
                              />
                              <FieldError message={errors.price} />
                          </div>
                          <div className="form-group">
                              <FieldLabel value={data.size} max={limits['property.detail']}>{isHotel ? 'Area' : 'Size'}</FieldLabel>
                              <input
                                  type="text"
                                  maxLength={limits['property.detail']}
                                  value={data.size}
                                  onChange={(e) =>
                                      setData('size', e.target.value)
                                  }
                                  placeholder="e.g. 5 Katha or 12,000 sq ft"
                              />
                              <FieldError message={errors.size} />
                          </div>
                          {isHotel ? (
                          <div className="form-group">
                              <FieldLabel value={data.floors} max={limits['property.detail']}>Floors</FieldLabel>
                              <input
                                  type="text"
                                  maxLength={limits['property.detail']}
                                  value={data.floors}
                                  onChange={(e) => setData('floors', e.target.value)}
                                  placeholder="e.g. 12 floors + 2 basements"
                              />
                              <FieldError message={errors.floors} />
                          </div>
                          ) : (
                          <div className="form-group">
                              <label>Floors</label>
                              <div style={{ position: 'relative' }}>
                                  <span
                                      style={{
                                          position: 'absolute',
                                          top: '50%',
                                          left: 14,
                                          transform: 'translateY(-50%)',
                                          color: 'var(--muted)',
                                          fontSize: '0.85rem',
                                          pointerEvents: 'none',
                                      }}
                                  >
                                      G+
                                  </span>
                                  <input
                                      type="number"
                                      min={0}
                                      max={99}
                                      step={1}
                                      inputMode="numeric"
                                      value={data.floors}
                                      onChange={(e) =>
                                          setData(
                                              'floors',
                                              clampFloors(e.target.value),
                                          )
                                      }
                                      placeholder="12"
                                      style={{ paddingLeft: 40 }}
                                  />
                              </div>
                              <FieldError message={errors.floors} />
                          </div>
                          )}
                          <div className="form-group">
                              <label>Featured</label>
                              <label
                                  className="featured-check"
                                  style={{ marginTop: 10 }}
                              >
                                  <input
                                      type="checkbox"
                                      checked={data.isFeatured}
                                      onChange={(e) =>
                                          setData(
                                              'isFeatured',
                                              e.target.checked,
                                          )
                                      }
                                  />
                                  <span>Mark as Featured</span>
                              </label>
                          </div>
                      </div>

                      <div className="form-row cols-2">
                          <div className="form-group">
                              <FieldLabel value={data.construction_start_date} max={limits['property.date']}>Construction Start Date</FieldLabel>
                              <input
                                  type="text"
                                  maxLength={limits['property.date']}
                                  placeholder={DATE_PLACEHOLDER}
                                  value={data.construction_start_date}
                                  onChange={(e) =>
                                      setData(
                                          'construction_start_date',
                                          e.target.value,
                                      )
                                  }
                              />
                              <FieldError message={errors.construction_start_date} />
                          </div>
                          <div className="form-group">
                              <FieldLabel value={data.handover_date} max={limits['property.date']}>Handover Date</FieldLabel>
                              <input
                                  type="text"
                                  maxLength={limits['property.date']}
                                  placeholder={DATE_PLACEHOLDER}
                                  value={data.handover_date}
                                  onChange={(e) =>
                                      setData('handover_date', e.target.value)
                                  }
                              />
                              <FieldError message={errors.handover_date} />
                          </div>
                      </div>

                      <div className="form-group">
                          <FieldLabel value={data.google_map_url} max={limits['property.google_map_url']}>Google Map Embed URL</FieldLabel>
                          <input
                              maxLength={limits['property.google_map_url']}
                              type="url"
                              value={data.google_map_url}
                              onChange={(e) =>
                                  setData('google_map_url', e.target.value)
                              }
                          />
                          <FieldError message={errors.google_map_url} />
                      </div>
                      <div className="form-group">
                          <FieldLabel value={data.description} max={limits['property.description']}>Description</FieldLabel>
                          <textarea
                              value={data.description}
                              maxLength={limits['property.description']}
                              onChange={(e) =>
                                  setData('description', e.target.value)
                              }
                          />
                          <FieldError message={errors.description} />
                      </div>
                      <div className="form-group">
                          <FieldLabel value={data.surroundings} max={limits['property.surroundings']}>Surroundings</FieldLabel>
                          <textarea
                              value={data.surroundings}
                              maxLength={limits['property.surroundings']}
                              onChange={(e) =>
                                  setData('surroundings', e.target.value)
                              }
                          />
                          <FieldError message={errors.surroundings} />
                      </div>
                  </div>

                  {/* Apartment Details */}
                  <div className="section-card">
                      <div className="section-title">
                          <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                          >
                              <rect x="3" y="3" width="18" height="18" rx="2" />
                              <path d="M9 9h6M9 12h6M9 15h4" />
                          </svg>
                          {isHotel ? 'Hotel Details' : 'Apartment Details'}
                      </div>
                      {isHotel ? (
                      <div className="form-row cols-2">
                          <div className="form-group">
                              <FieldLabel value={data.rooms} max={limits['property.detail']}>Rooms</FieldLabel>
                              <input
                                  type="text"
                                  maxLength={limits['property.detail']}
                                  value={data.rooms}
                                  onChange={(e) => setData('rooms', e.target.value)}
                                  placeholder="e.g. 264"
                              />
                              <FieldError message={errors.rooms} />
                          </div>
                          <div className="form-group">
                              <label>Star Rating</label>
                              <select
                                  value={data.star_rating}
                                  onChange={(e) => setData('star_rating', e.target.value)}
                                  className="h-10"
                              >
                                  <option value="">Select rating</option>
                                  {STAR_RATINGS.map((n) => (
                                      <option key={n} value={n}>
                                          {n} Star
                                      </option>
                                  ))}
                              </select>
                              <FieldError message={errors.star_rating} />
                          </div>
                      </div>
                      ) : (
                      <div className="form-row cols-3">
                          <div className="form-group">
                              <FieldLabel value={(data as any).apartment_size} max={limits['property.apartment_size']}>Apartment Size</FieldLabel>
                              <input
                                  type="text"
                                  maxLength={limits['property.apartment_size']}
                                  value={(data as any).apartment_size}
                                  onChange={(e) =>
                                      setData('apartment_size' as any, e.target.value)
                                  }
                                  placeholder="e.g. 1200 sq ft or 1,175-1,250 sq ft"
                              />
                              <FieldError message={errors.apartment_size} />
                          </div>
                          <div className="form-group">
                              <FieldLabel value={data.bedroom} max={limits['property.detail']}>Bedroom</FieldLabel>
                              <input
                                  type="text"
                                  maxLength={limits['property.detail']}
                                  value={data.bedroom}
                                  onChange={(e) =>
                                      setData('bedroom', e.target.value)
                                  }
                                  placeholder="e.g. 3 or 2-3"
                              />
                              <FieldError message={errors.bedroom} />
                          </div>
                          <div className="form-group">
                              <FieldLabel value={data.bathroom} max={limits['property.detail']}>Bathroom</FieldLabel>
                              <input
                                  type="text"
                                  maxLength={limits['property.detail']}
                                  value={data.bathroom}
                                  onChange={(e) =>
                                      setData('bathroom', e.target.value)
                                  }
                                  placeholder="e.g. 3 or 2-4"
                              />
                              <FieldError message={errors.bathroom} />
                          </div>
                          {[
                              { key: 'balcony', label: 'Balcony' },
                              { key: 'kitchen', label: 'Kitchen' },
                              { key: 'living_dining', label: 'Living/Dining' },
                          ].map(({ key, label }) => (
                              <div className="form-group" key={key}>
                                  <FieldLabel value={(data as any)[key]} max={limits['property.detail']}>{label}</FieldLabel>
                                  <input
                                      maxLength={limits['property.detail']}
                                      type="text"
                                      value={(data as any)[key]}
                                      onChange={(e) =>
                                          setData(key as any, e.target.value)
                                      }
                                  />
                              </div>
                          ))}
                      </div>
                      )}
                      <div className="form-row cols-4">
                          {[
                              { key: 'parking', label: 'Parking' },
                              { key: 'garage_no', label: 'Garage No.' },
                          ].map(({ key, label }) => (
                              <div className="form-group" key={key}>
                                  <FieldLabel value={(data as any)[key]} max={limits['property.detail']}>{label}</FieldLabel>
                                  <input
                                      maxLength={limits['property.detail']}
                                      type="text"
                                      value={(data as any)[key]}
                                      onChange={(e) =>
                                          setData(key as any, e.target.value)
                                      }
                                  />
                              </div>
                          ))}
                          <div className="form-group">
                              <FieldLabel value={data.garage_size} max={limits['property.detail']}>Garage Size</FieldLabel>
                              <input
                                  type="text"
                                  maxLength={limits['property.detail']}
                                  value={data.garage_size}
                                  onChange={(e) =>
                                      setData('garage_size', e.target.value)
                                  }
                                  placeholder="e.g. 120 sq ft"
                              />
                              <FieldError message={errors.garage_size} />
                          </div>
                          <div className="form-group">
                              <label>{isHotel ? 'Direction' : 'Apt Direction'}</label>
                              <select
                                  value={data.apartment_direction}
                                  onChange={(e) =>
                                      setData('apartment_direction', e.target.value)
                                  }
                                  className="h-10"
                              >
                                  <option value="">Select direction</option>
                                  {APARTMENT_DIRECTIONS.map((dir) => (
                                      <option key={dir} value={dir}>
                                          {dir}
                                      </option>
                                  ))}
                              </select>
                              <FieldError message={errors.apartment_direction} />
                          </div>
                      </div>
                      <div className="form-group">
                          <label>YouTube Video ID</label>
                          <input
                              type="text"
                              value={data.youtube_video_id}
                              onChange={(e) =>
                                  setData(
                                      'youtube_video_id',
                                      extractYoutubeId(e.target.value),
                                  )
                              }
                              placeholder="e.g. dQw4w9WgXcQ"
                              pattern="[A-Za-z0-9_-]{11}"
                              title="Paste the 11-character YouTube video ID, or a full YouTube URL (the ID will be extracted automatically)"
                          />
                          <FieldError message={errors.youtube_video_id} />
                      </div>
                  </div>

                  {/* Facilities */}
                  <div className="section-card">
                      <div className="section-title">
                          <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                          >
                              <path d="M9 11l3 3L22 4" />
                              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                          </svg>
                          Facilities
                      </div>
                      <div className="checkbox-group">
                          {facilities.map((f) => (
                              <div
                                  key={f.id}
                                  className={`checkbox-item ${data.facilities.includes(f.id) ? 'checked' : ''}`}
                                  onClick={() => toggleFacility(f.id)}
                                  style={{ cursor: 'pointer' }}
                              >
                                  <input
                                      type="checkbox"
                                      checked={data.facilities.includes(f.id)}
                                      onChange={() => toggleFacility(f.id)}
                                      onClick={(e) => e.stopPropagation()}
                                  />
                                  {f.name}
                              </div>
                          ))}
                      </div>
                  </div>

                  {/* Tags */}
                  <div className="section-card">
                      <div className="section-title">
                          <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                          >
                              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                              <line x1="7" y1="7" x2="7.01" y2="7" />
                          </svg>
                          Tags
                      </div>
                      <div className="checkbox-group">
                          {tags.map((t) => (
                              <div
                                  key={t.id}
                                  className={`checkbox-item ${data.tags.includes(t.id) ? 'checked' : ''}`}
                                  onClick={() => toggleTag(t.id)}
                                  style={{ cursor: 'pointer' }}
                              >
                                  <input
                                      type="checkbox"
                                      checked={data.tags.includes(t.id)}
                                      onChange={() => toggleTag(t.id)}
                                      onClick={(e) => e.stopPropagation()}
                                  />
                                  {t.name}
                              </div>
                          ))}
                      </div>
                  </div>

                  {/* Images */}
                  <div className="section-card">
                      <div className="section-title">
                          <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                          >
                              <rect x="3" y="3" width="18" height="18" rx="2" />
                              <circle cx="8.5" cy="8.5" r="1.5" />
                              <path d="M21 15l-5-5L5 21" />
                          </svg>
                          Images
                      </div>

                      <div
                          className="form-row cols-2"
                          style={{ alignItems: 'start' }}
                      >
                          <div className="form-group">
                              <label>
                                  Thumbnail (leave empty to keep current)
                              </label>
                              <div className="img-uploader">
                                  <input
                                      ref={thumbRef}
                                      type="file"
                                      accept="image/webp"
                                      className="uploader-input"
                                      onChange={handleThumb}
                                  />
                                  <div
                                      style={{
                                          fontSize: '2rem',
                                          marginBottom: 8,
                                          pointerEvents: 'none',
                                      }}
                                  >
                                      🖼️
                                  </div>
                                  <p
                                      style={{
                                          fontSize: '0.8rem',
                                          color: 'var(--muted)',
                                          pointerEvents: 'none',
                                      }}
                                  >
                                      Drag & drop or{' '}
                                      <span style={{ color: 'var(--gold)' }}>
                                          browse
                                      </span>
                                  </p>
                                  <p
                                      style={{
                                          marginTop: 4,
                                          fontSize: '0.72rem',
                                          color: 'var(--muted)',
                                          pointerEvents: 'none',
                                      }}
                                  >
                                      WEBP only · Max 300KB (Target under 150KB)
                                  </p>
                                  <p
                                      style={{
                                          marginTop: 2,
                                          fontSize: '0.72rem',
                                          color: 'var(--muted)',
                                          pointerEvents: 'none',
                                      }}
                                  >
                                      Recommended 1200 × 1600 px (3:4 portrait) · Min 750 × 1000 px
                                  </p>
                              </div>
                              <ImageSizeWarning warnings={thumbCheck.warnings} />
                              {errors.thumbnail && (
                                  <p
                                      style={{
                                          color: '#FF8080',
                                          fontSize: '0.75rem',
                                          marginTop: 5,
                                      }}
                                  >
                                      {errors.thumbnail}
                                  </p>
                              )}
                          </div>
                          <div className="form-group">
                              <label>Thumbnail Preview</label>
                              <div
                                  className="preview-box"
                                  style={{ maxWidth: 210, maxHeight: 280, aspectRatio: '3/4', margin: '0 auto' }}
                              >
                                  {thumbPreview || existingThumb ? (
                                      <img
                                          src={thumbPreview ?? existingThumb!}
                                          style={{
                                              width: '100%',
                                              height: '100%',
                                              objectFit: 'cover',
                                          }}
                                          alt="thumb"
                                      />
                                  ) : (
                                      <div
                                          style={{
                                              color: 'var(--muted)',
                                              fontSize: '0.78rem',
                                              textAlign: 'center',
                                              padding: 20,
                                          }}
                                      >
                                          📷
                                          <br />
                                          No image
                                      </div>
                                  )}
                              </div>
                          </div>
                      </div>

                      {existingImages.length > 0 && (
                          <div className="form-group">
                              <label style={{ marginBottom: 12 }}>
                                  Existing Project Images{' '}
                                  <span
                                      className="badge"
                                      style={{ marginLeft: 8 }}
                                  >
                                      {existingImages.length}{' '}
                                      {existingImages.length === 1
                                          ? 'Image'
                                          : 'Images'}
                                  </span>
                              </label>
                              <div className="img-grid">
                                  {existingImages.map((img) => (
                                      <div
                                          key={img.id}
                                          style={{
                                              position: 'relative',
                                              borderRadius: 10,
                                              overflow: 'hidden',
                                              border: '1px solid var(--border)',
                                              background: 'var(--surface)',
                                              opacity: deletingImageIds.has(
                                                  img.id,
                                              )
                                                  ? 0.4
                                                  : 1,
                                              transform: deletingImageIds.has(
                                                  img.id,
                                              )
                                                  ? 'scale(0.95)'
                                                  : 'none',
                                              transition:
                                                  'opacity 0.3s, transform 0.3s',
                                          }}
                                      >
                                          <img
                                              src={img.url}
                                              alt={img.image}
                                              style={{
                                                  width: '100%',
                                                  height: 130,
                                                  objectFit: 'cover',
                                                  display: 'block',
                                              }}
                                          />
                                          <button
                                              type="button"
                                              onClick={() =>
                                                  deleteExistingImage(img.id)
                                              }
                                              disabled={deletingImageIds.has(
                                                  img.id,
                                              )}
                                              style={{
                                                  position: 'absolute',
                                                  top: 6,
                                                  right: 6,
                                                  background:
                                                      'rgba(255,80,80,0.85)',
                                                  border: 'none',
                                                  borderRadius: 6,
                                                  color: '#fff',
                                                  fontSize: '0.72rem',
                                                  fontWeight: 600,
                                                  padding: '4px 8px',
                                                  cursor: 'pointer',
                                              }}
                                          >
                                              {deletingImageIds.has(img.id)
                                                  ? '...'
                                                  : '🗑️ Delete'}
                                          </button>
                                      </div>
                                  ))}
                              </div>
                          </div>
                      )}

                      <div className="form-group">
                          <label>Add More Project Images</label>
                          <div className="img-uploader">
                              <input
                                  ref={imagesRef}
                                  type="file"
                                  accept="image/webp"
                                  multiple
                                  className="uploader-input"
                                  onChange={handleProjectImages}
                              />
                              <div
                                  style={{
                                      fontSize: '2rem',
                                      marginBottom: 8,
                                      pointerEvents: 'none',
                                  }}
                              >
                                  🗂️
                              </div>
                              <p
                                  style={{
                                      fontSize: '0.8rem',
                                      color: 'var(--muted)',
                                      pointerEvents: 'none',
                                  }}
                              >
                                  Select multiple images ·{' '}
                                  <span style={{ color: 'var(--gold)' }}>
                                      browse
                                  </span>
                              </p>
                              <p
                                  style={{
                                      marginTop: 4,
                                      fontSize: '0.72rem',
                                      color: 'var(--muted)',
                                      pointerEvents: 'none',
                                  }}
                              >
                                  WEBP only · Max 2MB each
                              </p>
                              <p
                                  style={{
                                      marginTop: 2,
                                      fontSize: '0.72rem',
                                      color: 'var(--muted)',
                                      pointerEvents: 'none',
                                  }}
                              >
                                  Recommended 1920 × 1080 px (16:9 landscape) · Keep the subject centred
                              </p>
                          </div>
                          <ImageSizeWarning warnings={galleryCheck.warnings} />
                          {errors.project_images && (
                              <p
                                  style={{
                                      color: '#FF8080',
                                      fontSize: '0.75rem',
                                      marginTop: 5,
                                  }}
                              >
                                  {errors.project_images}
                              </p>
                          )}
                          {projectImagePreviews.length > 0 && (
                              <div
                                  style={{
                                      display: 'flex',
                                      gap: 10,
                                      flexWrap: 'wrap',
                                      marginTop: 12,
                                  }}
                              >
                                  {projectImagePreviews.map((src, i) => (
                                      <div
                                          key={i}
                                          style={{
                                              position: 'relative',
                                              width: 90,
                                              height: 70,
                                              borderRadius: 8,
                                              overflow: 'hidden',
                                              border: '1px solid var(--border)',
                                          }}
                                      >
                                          <img
                                              src={src}
                                              style={{
                                                  width: '100%',
                                                  height: '100%',
                                                  objectFit: 'cover',
                                              }}
                                              alt={`img-${i}`}
                                          />
                                          <button
                                              type="button"
                                              onClick={() => removeProjectImage(i)}
                                              title="Remove image"
                                              style={{
                                                  position: 'absolute',
                                                  top: 4,
                                                  right: 4,
                                                  width: 20,
                                                  height: 20,
                                                  borderRadius: '50%',
                                                  border: 'none',
                                                  background: 'rgba(0,0,0,0.65)',
                                                  color: '#fff',
                                                  fontSize: '0.7rem',
                                                  lineHeight: 1,
                                                  cursor: 'pointer',
                                                  display: 'flex',
                                                  alignItems: 'center',
                                                  justifyContent: 'center',
                                              }}
                                          >
                                              ✕
                                          </button>
                                      </div>
                                  ))}
                              </div>
                          )}
                      </div>
                  </div>

                  <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                      <button
                          type="submit"
                          className="btn-primary"
                          disabled={processing}
                      >
                          {processing ? 'Updating...' : 'Update Property'}
                      </button>
                  </div>
              </form>
          )}
      </>
  );
}

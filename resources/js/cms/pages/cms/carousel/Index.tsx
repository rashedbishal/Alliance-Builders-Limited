import { useForm } from '@inertiajs/react';
import { useState, useRef } from 'react';
import { route } from 'ziggy-js';
import { FieldLabel } from '@/cms/components/FieldLabel';
import { IMAGE_SPECS, ImageSizeWarning, useImageSizeCheck } from '@/cms/components/ImageSizeWarning';
import CMSLayout from '@/cms/layouts/CMSLayout';
import type { Carousel } from '@/cms/types/cms';
import { useFieldLimits } from '@/hooks/useFieldLimits';

const isWebp = (file: File) =>
    file.type === 'image/webp' ||
    file.name.toLowerCase().endsWith('.webp');

const MAX_SIZE_BYTES = 300 * 1024; // 300 KB limit

interface ProjectOption {
  id: number;
  name: string;
  slug: string;
}

interface Props {
  carousels: Carousel[];
  projects?: ProjectOption[];
}

function CarouselCard({ carousel, index, projects = [] }: { carousel: Carousel; index: number; projects?: ProjectOption[] }) {
    const limits = useFieldLimits();
    const imageCheck = useImageSizeCheck(IMAGE_SPECS.carousel);
    const { data, setData, post, processing, errors, setError, clearErrors } = useForm({
        position: String(index + 1),
        property_name: carousel.property_name ?? '',
        description: carousel.description ?? '',
        project_id: carousel.project_id ? String(carousel.project_id) : '',
        image: null as File | null,
    });

  const [preview, setPreview] = useState<string | null>(
    carousel.image ? `${carousel.image}` : null
  );
  const [objectFit, setObjectFit] = useState<'contain' | 'cover'>('contain');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isWebp(file)) {
        imageCheck.clear();
        setError('image', 'Only WEBP images are allowed.');
        e.target.value = '';
        return;
    }

    if (file.size > MAX_SIZE_BYTES) {
        imageCheck.clear();
        const fileSizeKb = Math.round(file.size / 1024);
        setError('image', `File size is ${fileSizeKb}KB. Maximum allowed file size is 300KB (aim for < 150KB for fast web load times).`);
        e.target.value = '';
        return;
    }

    clearErrors('image');
    setData('image', file);
    setPreview(URL.createObjectURL(file));
    imageCheck.check(file);
  };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!data.property_name || !data.property_name.trim()) {
            setError('property_name', 'Property name is required.');
            return;
        }

        if (!data.description || !data.description.trim()) {
            setError('description', 'Description is required.');
            return;
        }

        if (data.description.length > limits['carousel.description']) {
            setError('description', `Description must not exceed ${limits['carousel.description']} characters.`);
            return;
        }

        clearErrors('property_name', 'description');

        post(route('update-carousel'), {
            forceFormData: true,
            preserveScroll: true,
        });
    };

  return (
      <div className="banner-card">
          <div className="banner-num">BANNER {index + 1}</div>
          <form onSubmit={handleSubmit}>
              <input type="hidden" name="position" value={data.position} />

              <div className="form-row cols-3" style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                      <FieldLabel value={data.property_name} max={limits['carousel.property_name']}>
                          Property Name <span style={{ color: '#FF8080' }}>*</span>
                      </FieldLabel>
                      <input
                          type="text"
                          required
                          maxLength={limits['carousel.property_name']}
                          value={data.property_name}
                          onChange={(e) => {
                              clearErrors('property_name');
                              setData('property_name', e.target.value);
                          }}
                          placeholder="Enter property name..."
                      />
                      {errors.property_name && (
                          <span style={{ marginTop: 4, display: 'block', color: '#FF8080', fontSize: '0.78rem' }}>
                              {errors.property_name}
                          </span>
                      )}
                  </div>
                  <div className="form-group">
                      <label>Link to Project (Optional)</label>
                      <select
                          value={data.project_id}
                          onChange={(e) => {
                              const selectedId = e.target.value;
                              setData('project_id', selectedId);
                              // Auto-fill property name if name is empty or default
                              const proj = projects.find(p => String(p.id) === selectedId);
                              if (proj && (!data.property_name || data.property_name.trim() === '')) {
                                  setData('property_name', proj.name);
                              }
                          }}
                          style={{
                              width: '100%',
                              padding: '10px 12px',
                              borderRadius: 8,
                              background: 'var(--bg-input, #0f172a)',
                              color: '#fff',
                              border: '1px solid var(--border, #334155)',
                              fontSize: '0.88rem',
                          }}
                      >
                          <option value="">-- No Project Linked --</option>
                          {projects.map((proj) => (
                              <option key={proj.id} value={proj.id}>
                                  {proj.name}
                              </option>
                          ))}
                      </select>
                  </div>
                  <div className="form-group">
                      <FieldLabel value={data.description} max={limits['carousel.description']}>
                          Description <span style={{ color: '#FF8080' }}>*</span>
                      </FieldLabel>
                      <input
                          type="text"
                          required
                          maxLength={limits['carousel.description']}
                          value={data.description}
                          onChange={(e) => {
                              clearErrors('description');
                              setData('description', e.target.value);
                          }}
                          placeholder="Enter a concise carousel description..."
                      />
                      {errors.description && (
                          <span style={{ marginTop: 4, display: 'block', color: '#FF8080', fontSize: '0.78rem' }}>
                              {errors.description}
                          </span>
                      )}
                  </div>
              </div>

              <div className="form-row cols-2" style={{ alignItems: 'start' }}>
                  <div className="form-group">
                      <label>Upload Image</label>
                      <div className="img-uploader">
                          <input
                              ref={fileRef}
                              type="file"
                              accept="image/webp"
                              className="uploader-input"
                              onChange={handleFile}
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
                              WEBP format · Max 300KB · Leave empty to keep current
                          </p>
                      </div>
                      <div
                          style={{
                              marginTop: 8,
                              padding: '8px 12px',
                              borderRadius: 6,
                              background: 'rgba(201,168,76,0.06)',
                              border: '1px solid rgba(201,168,76,0.15)',
                              fontSize: '0.75rem',
                              color: 'var(--gold-light)',
                          }}
                      >
                          💡 <strong>Recommended:</strong> 1920 × 1080px (16:9) or 2560 × 1080px (21:9) · <strong>Strict Max 300KB</strong> (Target &lt; 150KB for fast loads) · WEBP format
                      </div>
                      <ImageSizeWarning warnings={imageCheck.warnings} />
                      {errors.image && (
                          <span className="text-sm text-red-500" style={{ marginTop: 6, display: 'block', color: '#FF8080', fontSize: '0.78rem' }}>
                              {errors.image}
                          </span>
                      )}
                  </div>
                  <div className="form-group">
                      <div
                          style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              marginBottom: 6,
                          }}
                      >
                          <label style={{ margin: 0 }}>Preview</label>
                          {preview && (
                              <div style={{ display: 'flex', gap: 6 }}>
                                  <button
                                      type="button"
                                      onClick={() => setObjectFit('contain')}
                                      style={{
                                          padding: '2px 8px',
                                          fontSize: '0.7rem',
                                          borderRadius: 4,
                                          border: '1px solid var(--border)',
                                          background:
                                              objectFit === 'contain'
                                                  ? 'var(--gold)'
                                                  : 'transparent',
                                          color:
                                              objectFit === 'contain'
                                                  ? '#000'
                                                  : 'var(--text)',
                                          cursor: 'pointer',
                                          fontWeight: 600,
                                      }}
                                  >
                                      Fit Uncropped
                                  </button>
                                  <button
                                      type="button"
                                      onClick={() => setObjectFit('cover')}
                                      style={{
                                          padding: '2px 8px',
                                          fontSize: '0.7rem',
                                          borderRadius: 4,
                                          border: '1px solid var(--border)',
                                          background:
                                              objectFit === 'cover'
                                                  ? 'var(--gold)'
                                                  : 'transparent',
                                          color:
                                              objectFit === 'cover'
                                                  ? '#000'
                                                  : 'var(--text)',
                                          cursor: 'pointer',
                                          fontWeight: 600,
                                      }}
                                  >
                                      Fill Frame
                                  </button>
                              </div>
                          )}
                      </div>
                      <div
                          className="preview-box"
                          style={{
                              minHeight: 220,
                              maxHeight: 280,
                              width: '100%',
                              aspectRatio: '16/9',
                              background: '#0a0b0e',
                              borderRadius: 10,
                              overflow: 'hidden',
                              border: '1px solid var(--border)',
                          }}
                      >
                          {preview ? (
                              <img
                                  src={preview}
                                  style={{
                                      width: '100%',
                                      height: '100%',
                                      objectFit: objectFit,
                                  }}
                                  alt="preview"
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
                                  No image selected
                              </div>
                          )}
                      </div>
                  </div>
              </div>

              <button
                  type="submit"
                  className="btn-primary"
                  disabled={processing}
              >
                  {processing ? 'Saving...' : 'Update Banner'}
              </button>
          </form>
      </div>
  );
}

export default function CarouselIndex({ carousels, projects = [] }: Props) {
  return (
    <CMSLayout title="Carousel Banner" breadcrumb="Carousel Banner">
      <div className="page-header">
        <h2>Carousel Banner</h2>
        <p>Manage the homepage carousel banners and project links</p>
        <div className="gold-line" />
      </div>

      <div className="section-card">
        <div className="section-title">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="2" y="6" width="20" height="12" rx="2"/>
            <path d="M17 12H7M12 7l5 5-5 5"/>
          </svg>
          Banner Management
        </div>

        {carousels.map((carousel, i) => (
          <CarouselCard key={carousel.id} carousel={carousel} index={i} projects={projects} />
        ))}
      </div>
    </CMSLayout>
  );
}

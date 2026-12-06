<?php

namespace App\Http\Controllers;

use App\Models\Config\Details;
use App\Models\Config\Facility;
use App\Models\Config\LegalPage;
use App\Models\Config\Location;
use App\Models\Config\PageContent;
use App\Models\Config\ProjectType;
use App\Models\Config\SiteSetting;
use App\Models\Config\Tag;
use App\Models\Inquiry\Contact;
use App\Models\Properties\Project;
use App\Models\Releases\MediaCoverage;
use App\Models\Releases\Popup;
use App\Models\Visual\Carousel;
use App\Models\Visual\Gallery;
use App\Models\Visual\Image;
use App\Models\Visual\ProjectImage;
use App\Models\Visual\Testimonial;
use App\Models\Visual\Video;
use App\Services\FieldLimits;
use App\Services\ImageOptimizer;
use App\Services\RichTextSanitizer;
use App\Services\Seo;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class CMSController extends Controller
{
    /**
     * Shared validation rules for project/unit-detail fields, enforced
     * server-side since the CMS form's own constraints (number ranges,
     * fixed direction dropdown) can be bypassed client-side. Hotel & Resort
     * projects take floors as free text and have rooms and a star rating.
     */
    private function projectDetailValidationRules(bool $isHotel): array
    {
        return [
            'price' => 'nullable|integer|min:0',
            'floors' => $isHotel
                ? ['nullable', 'string', FieldLimits::max('property.detail')]
                : ['nullable', 'regex:/^G\+[0-9]{1,2}$/'],
            // Free text (e.g. "5 Katha", "1,175-1,250 sq ft", "2-3", "Studio"), not just numbers;
            // the admin types the unit, so nothing assumes sq ft.
            'size' => ['nullable', 'string', FieldLimits::max('property.detail')],
            'name' => ['nullable', 'string', FieldLimits::max('property.name')],
            'address' => ['nullable', 'string', FieldLimits::max('property.address')],
            'apartment_size' => ['nullable', 'string', FieldLimits::max('property.apartment_size')],
            'garage_size' => ['nullable', 'string', FieldLimits::max('property.detail')],
            'bedroom' => ['nullable', 'string', FieldLimits::max('property.detail')],
            'bathroom' => ['nullable', 'string', FieldLimits::max('property.detail')],
            'balcony' => ['nullable', 'string', FieldLimits::max('property.detail')],
            'kitchen' => ['nullable', 'string', FieldLimits::max('property.detail')],
            'living_dining' => ['nullable', 'string', FieldLimits::max('property.detail')],
            'parking' => ['nullable', 'string', FieldLimits::max('property.detail')],
            'garage_no' => ['nullable', 'string', FieldLimits::max('property.detail')],
            'apartment_direction' => 'nullable|in:North,North-East,East,South-East,South,South-West,West,North-West',
            'rooms' => ['nullable', 'string', FieldLimits::max('property.detail')],
            'star_rating' => 'nullable|integer|between:1,5',
            // Free text: the owner gives a year, a month or a full date ("2027", "Mar 2027", "06 Mar 2027").
            'construction_start_date' => ['nullable', 'string', FieldLimits::max('property.date')],
            'handover_date' => ['nullable', 'string', FieldLimits::max('property.date')],
            'description' => ['nullable', 'string', FieldLimits::max('property.description')],
            'surroundings' => ['nullable', 'string', FieldLimits::max('property.surroundings')],
            'google_map_url' => ['nullable', 'url', FieldLimits::max('property.google_map_url')],
            'youtube_video_id' => ['nullable', 'regex:/^[A-Za-z0-9_-]{11}$/'],
        ];
    }

    private function projectDetailValidationMessages(): array
    {
        return [
            'floors.regex' => 'Please enter a valid number of floors (0-99).',
            'google_map_url.url' => 'Please enter a valid URL (e.g. https://maps.google.com/...).',
            'youtube_video_id.regex' => 'Please enter a valid YouTube video ID (11 characters, e.g. dQw4w9WgXcQ) — not a full URL.',
        ];
    }

    /**
     * The map/video fields are rendered directly into an <iframe> src on the
     * frontend, which only works with an embed-shaped URL: a normal
     * Google Maps share/place link (or a full YouTube watch/share URL, if
     * pasted instead of the bare video ID) silently fails to embed. Rewrite
     * both into the shape the frontend actually needs before validating.
     */
    private function normalizeMediaLinks(Request $request): void
    {
        $request->merge([
            'google_map_url' => $this->normalizeGoogleMapUrl($request->input('google_map_url')),
            'youtube_video_id' => $this->extractYoutubeId($request->input('youtube_video_id')),
        ]);
    }

    /**
     * The project size and unit-detail fields are free text, but a JSON client may still send a
     * bare number (e.g. bedroom: 3); cast those to strings so the `string`
     * rule accepts them instead of rejecting a perfectly valid value.
     */
    private function normalizeFreeTextDetails(Request $request): void
    {
        foreach (['size', 'apartment_size', 'garage_size', 'bedroom', 'bathroom', 'rooms', 'floors', 'construction_start_date', 'handover_date'] as $key) {
            $value = $request->input($key);

            if (is_int($value) || is_float($value)) {
                $request->merge([$key => (string) $value]);
            }
        }
    }

    /** Whether the request's project type is Hotels & Resorts. */
    private function isHotelRequest(Request $request): bool
    {
        $typeId = $request->input('project_type_id');

        return is_numeric($typeId) && (bool) ProjectType::find($typeId)?->isHotel();
    }

    /**
     * The details row values for a save. Fields the project's type does not use
     * are cleared: apartment unit details for a hotel, rooms and star rating otherwise.
     */
    private function projectDetailAttributes(Request $request, bool $isHotel): array
    {
        $apartmentOnly = ['apartment_size', 'bedroom', 'bathroom', 'balcony', 'kitchen', 'living_dining'];
        $hotelOnly = ['rooms', 'star_rating'];
        $shared = ['parking', 'garage_no', 'garage_size', 'apartment_direction', 'youtube_video_id'];

        $attributes = [];
        foreach ([...$apartmentOnly, ...$hotelOnly, ...$shared] as $key) {
            $attributes[$key] = $request->input($key);
        }

        foreach ($isHotel ? $apartmentOnly : $hotelOnly as $key) {
            $attributes[$key] = null;
        }

        // An empty select arrives as '' (or null); store "no rating" as null.
        $attributes['star_rating'] = filled($attributes['star_rating']) ? (int) $attributes['star_rating'] : null;

        return $attributes;
    }

    private function extractYoutubeId(?string $value): ?string
    {
        if (! $value) {
            return $value;
        }

        $value = trim($value);

        if (preg_match('/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/', $value, $matches)) {
            return $matches[1];
        }

        return $value;
    }

    private function normalizeGoogleMapUrl(?string $value): ?string
    {
        if (! $value) {
            return $value;
        }

        $value = trim($value);

        if (str_contains($value, 'output=embed') || str_contains($value, '/maps/embed')) {
            return $value;
        }

        $resolved = $this->resolveShortenedMapUrl($value);

        if (
            preg_match('/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/', $resolved, $matches)
            || preg_match('/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/', $resolved, $matches)
            || preg_match('/@(-?\d+\.\d+),(-?\d+\.\d+)/', $resolved, $matches)
        ) {
            return "https://www.google.com/maps?q={$matches[1]},{$matches[2]}&output=embed";
        }

        return $value;
    }

    /**
     * A pasted maps.app.goo.gl / goo.gl short link carries no coordinates
     * in the URL itself - they only appear after following the redirect.
     * Resolve it server-side (restricted to Google's own short-link hosts)
     * so the coordinate extraction above has something to match against.
     */
    private function resolveShortenedMapUrl(string $url): string
    {
        $host = parse_url($url, PHP_URL_HOST) ?? '';

        if (! str_ends_with($host, 'goo.gl')) {
            return $url;
        }

        try {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_NOBODY => true,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_MAXREDIRS => 5,
                CURLOPT_TIMEOUT => 5,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_USERAGENT => 'Mozilla/5.0',
            ]);
            curl_exec($ch);
            $effectiveUrl = curl_getinfo($ch, CURLINFO_EFFECTIVE_URL);
            curl_close($ch);

            return $effectiveUrl ?: $url;
        } catch (\Throwable) {
            return $url;
        }
    }

    public function carousel()
    {
        //        return view('carousel.index');
        $carousels = Carousel::with('project:id,name,slug')->select('id', 'property_name', 'description', 'image', 'project_id')->get();
        $projects = Project::select('id', 'name', 'slug')->orderBy('name')->get();

        return Inertia::render('cms/carousel/Index', ['carousels' => $carousels, 'projects' => $projects]);
    }

    public function propertyAdd()
    {
        $types = ProjectType::select('id', 'name')->get();
        $locations = Location::select('id', 'name')->orderBy('name')->get();
        $facilities = Facility::select('id', 'name')->get();
        $tags = Tag::select('id', 'name')->get();

        //        return view('property.add', compact('types', 'locations', 'facilities', 'tags'));
        return Inertia::render('cms/property/Add', compact('types', 'locations', 'facilities', 'tags'));
    }

    /** Rows per page on the CMS "Manage" lists. */
    private const MANAGE_PER_PAGE = 10;

    /** The trimmed `search` query value of a Manage list ('' when absent). */
    private function manageSearch(Request $request): string
    {
        return trim((string) $request->query('search', ''));
    }

    /** The `edit` query value of a Manage list: the id of the item whose form is open, or null. */
    private function manageEditId(Request $request): ?int
    {
        $id = $request->query('edit');

        return is_numeric($id) ? (int) $id : null;
    }

    /**
     * When a page past the end is requested (e.g. after deleting the last row of
     * the last page), the redirect to the last page that has rows; otherwise null.
     */
    private function redirectPastLastPage(LengthAwarePaginator $paginator)
    {
        if ($paginator->isEmpty() && $paginator->currentPage() > 1 && $paginator->total() > 0) {
            return redirect()->to($paginator->url($paginator->lastPage()));
        }

        return null;
    }

    public function propertyManage(Request $request)
    {
        $search = $this->manageSearch($request);
        $type = is_numeric($request->query('type')) ? (int) $request->query('type') : null;

        $projects = Project::query()
            ->select('id', 'name', 'project_id', 'project_type_id', 'location_id', 'isFeatured', 'created_at', 'updated_at')
            ->with(['projectType:id,name', 'location:id,name', 'image'])
            ->withCount('projectImages')
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('name', 'like', "%{$search}%")
                ->orWhere('project_id', 'like', "%{$search}%")
                ->orWhere('address', 'like', "%{$search}%")))
            ->when($type, fn ($query) => $query->where('project_type_id', $type))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(self::MANAGE_PER_PAGE)
            ->withQueryString();

        if ($redirect = $this->redirectPastLastPage($projects)) {
            return $redirect;
        }

        return Inertia::render('cms/property/Manage', [
            'projects' => $projects,
            'filters' => ['search' => $search, 'type' => $type, 'edit' => $this->manageEditId($request)],
            'types' => ProjectType::select('id', 'name')->get(),
            'locations' => Location::select('id', 'name')->orderBy('name')->get(),
            'facilities' => Facility::select('id', 'name')->get(),
            'tags' => Tag::select('id', 'name')->get(),
        ]);
    }

    public function propertyData($id)
    {
        return Project::with('tags', 'details', 'projectImages', 'facilities', 'location', 'image')->where('id', $id)->first();
    }

    public function mediaAdd()
    {
        //        return view('media.add');
        return Inertia::render('cms/media/Add');
    }

    public function mediaManage(Request $request)
    {
        $search = $this->manageSearch($request);
        $editId = $this->manageEditId($request);

        $mediaItems = MediaCoverage::with('image')
            ->select('id', 'media_title', 'media_type', 'news_hyperlink', 'isFeatured', 'created_at')
            ->when($search !== '', fn ($query) => $query->where('media_title', 'like', "%{$search}%"))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(self::MANAGE_PER_PAGE)
            ->withQueryString();

        if ($redirect = $this->redirectPastLastPage($mediaItems)) {
            return $redirect;
        }

        return Inertia::render('cms/media/Manage', [
            'mediaItems' => $mediaItems,
            'filters' => ['search' => $search, 'edit' => $editId],
            'editing' => $editId ? MediaCoverage::with('image')
                ->select('id', 'media_title', 'media_type', 'news_hyperlink', 'isFeatured', 'updated_at')
                ->find($editId) : null,
        ]);
    }

    public function galleryAdd()
    {
        $types = Gallery::select('id', 'type')->get();

        //        return view('gallery.add', compact('types'));
        return Inertia::render('cms/gallery/Add', compact('types'));
    }

    public function galleryRemove()
    {
        $types = Gallery::with('images', 'videos')->select('id', 'type')->get();

        //        return view('gallery.remove', compact('types'));
        return Inertia::render('cms/gallery/Remove', compact('types'));
    }

    public function popupAdd()
    {
        $popup = Popup::findOrFail(1);

        //        return view('popup.index', compact('popup'));
        return Inertia::render('cms/popup/Index', compact('popup'));
    }

    public function updateCarousel(Request $request)
    {
        $request->validate([
            'image' => 'nullable|file|mimes:webp',
            'project_id' => 'nullable|exists:projects,id',
            'property_name' => ['required', 'string', FieldLimits::max('carousel.property_name')],
            'description' => ['required', 'string', FieldLimits::max('carousel.description')],
        ]);
        switch ($request->input('position')) {
            case '1':
                $carouselData = Carousel::findOrFail(1);
                break;
            case '2':
                $carouselData = Carousel::findOrFail(2);
                break;
            case '3':
                $carouselData = Carousel::findOrFail(3);
                break;
            case '4':
                $carouselData = Carousel::findOrFail(4);
                break;
            case '5':
                $carouselData = Carousel::findOrFail(5);
                break;
            default:
                abort(500);
        }

        $carouselData->property_name = trim($request->input('property_name'));
        $carouselData->description = trim($request->input('description'));
        $carouselData->project_id = $request->input('project_id') ? (int) $request->input('project_id') : null;
        $carouselData->save();

        try {

            if ($request->hasFile('image')) {
                $imageFile = $request->file('image');

                // Unique filename per upload so the CDN/browser cache can't keep
                // serving a previous image under the same URL.
                $sanitizedName = "carousel-image-{$request->input('position')}-".now()->timestamp.'-'.Str::random(8).'.'.ImageOptimizer::extension($imageFile);

                $previousImage = $carouselData->getRawOriginal('image');

                if (! ImageOptimizer::optimizeAndStore($imageFile, 'home/carousel', $sanitizedName, 'public', 1920, 80)) {
                    throw new \RuntimeException('Failed to store the uploaded image.');
                }

                if ($previousImage) {
                    Storage::disk('public')->delete("home/carousel/{$previousImage}");
                }

                // IMPORTANT: store only filename because model accessor adds the path
                $carouselData->image = $sanitizedName;
            }

            $carouselData->save();

            return redirect()->route('dashboard')->with('success', 'Operation Successful');
        } catch (\Exception $e) {
            return redirect()->route('dashboard')->with('error', 'Operation Failed: '.$e->getMessage());
        }
    }

    public function saveProperty(Request $request)
    {
        $this->normalizeMediaLinks($request);
        $this->normalizeFreeTextDetails($request);
        $isHotel = $this->isHotelRequest($request);

        $request->validate(array_merge([
            'thumbnail' => 'nullable|file|mimes:webp',
            'project_images.*' => 'nullable|file|mimes:webp',
            'project_id' => ['nullable', 'string', FieldLimits::max('property.project_id')],
        ], $this->projectDetailValidationRules($isHotel)), $this->projectDetailValidationMessages());

        try {
            DB::transaction(function () use ($request, $isHotel) {
                $project = new Project;
                $project->name = $request->input('name');
                $project->address = $request->input('address');
                $project->google_map_url = $request->input('google_map_url');
                $project->price = $request->input('price');
                $project->size = $request->input('size');
                $project->floors = $request->input('floors');
                $project->construction_start_date = $request->input('construction_start_date');
                $project->handover_date = $request->input('handover_date');
                $project->isFeatured = $request->input('isFeatured');
                $project->description = $request->input('description');
                $project->surroundings = $request->input('surroundings');
                $project->project_type_id = $request->input('project_type_id');
                $project->location_id = $request->input('location_id');
                $project->project_id = $request->input('project_id');
                $project->project_type_id = $request->input('project_type_id');
                $project->save();

                $details = new Details;
                $details->forceFill($this->projectDetailAttributes($request, $isHotel));
                $project->details()->save($details);

                if ($request->has('facilities')) {
                    $project->facilities()->sync($request->facilities);
                }

                if ($request->has('tags')) {
                    $project->tags()->sync($request->tags);
                }

                if ($request->hasFile('thumbnail')) {
                    $imageFile = $request->file('thumbnail');
                    $sanitizedName = $project->slug.'-thumbnail-'.time().'-'.Str::random(8).'.'.ImageOptimizer::extension($imageFile);
                    if (! ImageOptimizer::optimizeAndStore($imageFile, 'properties/propertyThumbs', $sanitizedName, 'public', 1000, 80)) {
                        throw new \RuntimeException("Failed to store thumbnail image: {$sanitizedName}");
                    }

                    $image = new Image;
                    $image->path = $sanitizedName;
                    $image->project()->associate($project);
                    $image->save();
                }

                if ($request->hasFile('project_images')) {
                    foreach ($request->file('project_images') as $imageFile) {

                        // Unique name for each image to avoid conflicts
                        $sanitizedName = $project->slug.'-'.time().'-'.uniqid().'.'.
                            ImageOptimizer::extension($imageFile);

                        $storagePath = $project->projectType->storageFolder();
                        // Store in a separate folder (recommended)
                        if (! ImageOptimizer::optimizeAndStore($imageFile, $storagePath, $sanitizedName, 'public', 1920, 80)) {
                            throw new \RuntimeException("Failed to store project image: {$sanitizedName}");
                        }

                        // Save each image to Image model
                        $image = new ProjectImage;
                        $image->image = $sanitizedName;
                        $image->project()->associate($project);
                        $image->save();
                    }
                }
            });

            return redirect()->back()->with('success', 'Operation Successful');
        } catch (\Exception $e) {
            return redirect()->back()->with('error', 'Operation Failed: '.$e->getMessage());
        }
    }

    public function updateProperty(Request $request)
    {
        $this->normalizeMediaLinks($request);
        $this->normalizeFreeTextDetails($request);
        $isHotel = $this->isHotelRequest($request);

        $request->validate(array_merge([
            'thumbnail' => 'nullable|file|mimes:webp',
            'project_images.*' => 'nullable|file|mimes:webp',
            'project_id_db' => 'required|integer|exists:projects,id',
            'project_id' => [
                'required', 'string', FieldLimits::max('property.project_id'),
                Rule::unique('projects', 'project_id')->ignore($request->input('project_id_db')),
            ],
        ], $this->projectDetailValidationRules($isHotel)), $this->projectDetailValidationMessages() + [
            'project_id.unique' => 'Another project already uses this Project ID.',
        ]);

        // Gallery files live in a per-status folder, so a status change has to move
        // them; that happens only after the database changes have committed.
        $galleryMove = null;

        try {
            DB::transaction(function () use ($request, $isHotel, &$galleryMove) {
                $project = Project::findOrFail($request->input('project_id_db'));
                $oldCode = $project->project_id;
                // Looked up directly so the projectType relation is not cached with the old type.
                $oldFolder = ProjectType::find($project->project_type_id)?->storageFolder();
                $project->name = $request->input('name');
                $project->address = $request->input('address');
                $project->google_map_url = $request->input('google_map_url');
                $project->price = $request->input('price');
                $project->size = $request->input('size');
                $project->floors = $request->input('floors');
                $project->construction_start_date = $request->input('construction_start_date');
                $project->handover_date = $request->input('handover_date');
                $project->isFeatured = $request->input('isFeatured') ?? false;
                $project->description = $request->input('description');
                $project->surroundings = $request->input('surroundings');
                $project->project_type_id = $request->input('project_type_id');
                $project->location_id = $request->input('location_id');
                $project->project_id = $request->input('project_id');
                $project->save();

                // project_images follows the new code through its ON UPDATE CASCADE key;
                // the polymorphic attachments are re-pointed here.
                if ($project->project_id !== $oldCode) {
                    $this->repointProjectAttachments($project, $oldCode);
                }

                $newFolder = $project->projectType->storageFolder();
                if ($oldFolder && $oldFolder !== $newFolder) {
                    // Captured before this request's new uploads, which go straight to the new folder.
                    $galleryMove = [
                        'from' => $oldFolder,
                        'to' => $newFolder,
                        'files' => DB::table('project_images')->where('project_id', $project->project_id)->pluck('image')->all(),
                    ];
                }

                $project->details->forceFill($this->projectDetailAttributes($request, $isHotel));
                $project->details->save();

                if ($request->has('facilities')) {
                    $project->facilities()->sync($request->facilities);
                }

                if ($request->has('tags')) {
                    $project->tags()->sync($request->tags);
                }

                if ($request->hasFile('thumbnail')) {

                    $previousThumbnail = $project->image?->getRawOriginal('path');

                    $imageFile = $request->file('thumbnail');
                    $sanitizedName = $project->slug.'-thumbnail-'.time().'-'.Str::random(8).'.'.ImageOptimizer::extension($imageFile);
                    if (! ImageOptimizer::optimizeAndStore($imageFile, 'properties/propertyThumbs', $sanitizedName, 'public', 1000, 80)) {
                        throw new \RuntimeException("Failed to store thumbnail image: {$sanitizedName}");
                    }

                    if ($previousThumbnail) {
                        Storage::disk('public')->delete("properties/propertyThumbs/{$previousThumbnail}");
                    }

                    $image = $project->image ?: new Image;
                    $image->path = $sanitizedName;
                    $image->project()->associate($project);
                    $image->save();
                }

                if ($request->hasFile('project_images')) {
                    foreach ($request->file('project_images') as $imageFile) {

                        // Unique name for each image to avoid conflicts
                        $sanitizedName = $project->slug.'-'.time().'-'.uniqid().'.'.
                            ImageOptimizer::extension($imageFile);

                        $storagePath = $project->projectType->storageFolder();
                        // Store in a separate folder (recommended)
                        if (! ImageOptimizer::optimizeAndStore($imageFile, $storagePath, $sanitizedName, 'public', 1920, 80)) {
                            throw new \RuntimeException("Failed to store project image: {$sanitizedName}");
                        }

                        // Save each image to Image model
                        $image = new ProjectImage;
                        $image->image = $sanitizedName;
                        $image->project()->associate($project);
                        $image->save();
                    }
                }
            });
        } catch (\Exception $e) {
            return redirect()->back()->with('error', 'Operation Failed: '.$e->getMessage());
        }

        if ($galleryMove) {
            $failed = $this->moveGalleryFiles($galleryMove['from'], $galleryMove['to'], $galleryMove['files']);

            if ($failed > 0) {
                return redirect()->back()->with('error', "Project saved, but {$failed} gallery image(s) could not be moved to the new status folder. Please re-upload them.");
            }
        }

        return redirect()->back()->with('success', 'Operation Successful');
    }

    /**
     * Thumbnail, video, details, facilities, tags and metadata are attached to a
     * project by its code (projects.project_id) with no foreign key, so a code
     * change has to carry them over explicitly.
     */
    private function repointProjectAttachments(Project $project, string $oldCode): void
    {
        $type = $project->getMorphClass();
        $morphs = [
            'images' => 'imageable',
            'videos' => 'videoable',
            'details' => 'detailable',
            'facilitable' => 'facilitable',
            'taggable' => 'taggable',
            'metadata' => 'metadatable',
        ];

        foreach ($morphs as $table => $morph) {
            // The new code is unique among projects, so any rows already carrying it are
            // leftovers with no owner; clear them so they can't attach to this project.
            DB::table($table)
                ->where("{$morph}_type", $type)
                ->where("{$morph}_id", $project->project_id)
                ->delete();

            DB::table($table)
                ->where("{$morph}_type", $type)
                ->where("{$morph}_id", $oldCode)
                ->update(["{$morph}_id" => $project->project_id]);
        }
    }

    /**
     * Moves gallery files between status folders on the public disk. Files that are
     * already in place, or missing from the old folder, are left alone.
     *
     * @param  array<int, string>  $files
     * @return int number of files that could not be moved
     */
    private function moveGalleryFiles(string $from, string $to, array $files): int
    {
        $disk = Storage::disk('public');
        $failed = 0;

        foreach ($files as $file) {
            $source = "{$from}/{$file}";
            $target = "{$to}/{$file}";

            if ($disk->exists($target) || ! $disk->exists($source)) {
                continue;
            }

            try {
                if (! $disk->move($source, $target)) {
                    throw new \RuntimeException('move returned false');
                }
            } catch (\Throwable $e) {
                $failed++;
                Log::error("Failed to move project gallery image {$source} to {$target}: {$e->getMessage()}");
            }
        }

        return $failed;
    }

    public function destroyPropertyImage(Request $request)
    {
        try {
            DB::transaction(function () use ($request) {
                $image = ProjectImage::with('project.projectType')->findOrFail($request->input('image_id'));

                $storagePath = $image->project?->projectType?->storageFolder() ?? 'properties/projectImages';

                $filename = $image->getRawOriginal('image');

                if (Storage::disk('public')->exists($storagePath.'/'.$filename)) {
                    Storage::disk('public')->delete($storagePath.'/'.$filename);
                }

                $image->delete();
            });

            return response()->json(['success' => true]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    public function destroyProperty(Request $request)
    {
        try {
            DB::transaction(function () use ($request) {
                $project = Project::with('projectType')->findOrFail($request->input('project_db_id'));
                if ($project->image && Storage::disk('public')->exists(path: 'properties/propertyThumbs'.'/'.$project->image->getRawOriginal('path'))) {
                    Storage::disk('public')->delete('properties/propertyThumbs'.'/'.$project->image->getRawOriginal('path'));
                }

                $storagePath = $project->projectType->storageFolder();

                foreach ($project->projectImages as $projectImage) {
                    if (Storage::disk('public')->exists(path: $storagePath.'/'.$projectImage->getRawOriginal('image'))) {
                        Storage::disk('public')->delete($storagePath.'/'.$projectImage->getRawOriginal('image'));
                    }
                }

                $project->delete();
            });

            return redirect()->back()->with('success', 'Operation Successful');
        } catch (\Exception $e) {
            return redirect()->back()->with('error', 'Operation Failed: '.$e->getMessage());
        }
    }

    public function saveMedia(Request $request)
    {
        $request->validate([
            'media_title' => ['required', 'string', FieldLimits::max('media.title')],
            'media_type' => ['required', 'string', FieldLimits::max('media.type')],
            'news_hyperlink' => ['required', 'string', FieldLimits::max('media.link'), 'url'],
            'image' => 'required|file|mimes:webp',
        ], [
            'media_title.required' => 'Please enter a media title.',
            'media_type.required' => 'Please enter a media type.',
            'news_hyperlink.required' => 'Please enter a news hyperlink.',
            'news_hyperlink.url' => 'Please enter a valid URL (e.g. https://example.com/article).',
            'image.required' => 'Please upload an image.',
            'image.mimes' => 'Only WEBP images are allowed.',
        ]);

        try {
            DB::transaction(function () use ($request) {
                $isFeatured = (bool) $request->input('isFeatured');

                if ($isFeatured) {
                    MediaCoverage::where('isFeatured', true)->update(['isFeatured' => false]);
                }

                $media = new MediaCoverage;
                $media->media_title = $request->input('media_title');
                $media->media_type = $request->input('media_type');
                $media->news_hyperlink = $request->input('news_hyperlink');
                $media->isFeatured = $isFeatured;
                $media->save();

                if ($request->hasFile('image')) {
                    $imageFile = $request->file('image');
                    $sanitizedName = Str::slug($media->media_title).'-'.uniqid().'.'.ImageOptimizer::extension($imageFile);
                    ImageOptimizer::optimizeAndStore($imageFile, 'media', $sanitizedName, 'public', 1200, 80);

                    $image = new Image;
                    $image->path = $sanitizedName;
                    $image->project()->associate($media);
                    $image->save();
                }
            });

            return redirect()->back()->with('success', 'Operation Successful');
        } catch (\Exception $e) {
            return redirect()->back()->with('error', 'Operation Failed: '.$e->getMessage());
        }
    }

    public function updateMedia(Request $request)
    {
        $request->validate([
            'media_id' => 'required|exists:media_coverages,id',
            'media_title' => ['required', 'string', FieldLimits::max('media.title')],
            'media_type' => ['required', 'string', FieldLimits::max('media.type')],
            'news_hyperlink' => ['required', 'string', FieldLimits::max('media.link'), 'url'],
            'image' => 'nullable|file|mimes:webp',
        ], [
            'media_id.required' => 'Please select a media entry to edit.',
            'media_id.exists' => 'The selected media entry no longer exists.',
            'media_title.required' => 'Please enter a media title.',
            'media_type.required' => 'Please enter a media type.',
            'news_hyperlink.required' => 'Please enter a news hyperlink.',
            'news_hyperlink.url' => 'Please enter a valid URL (e.g. https://example.com/article).',
            'image.mimes' => 'Only WEBP images are allowed.',
        ]);

        try {
            DB::transaction(function () use ($request) {
                $media = MediaCoverage::with('image')->findOrFail($request->input('media_id'));
                $isFeatured = (bool) $request->input('isFeatured');

                if ($isFeatured) {
                    MediaCoverage::where('isFeatured', true)->where('id', '!=', $media->id)->update(['isFeatured' => false]);
                }

                $media->media_title = $request->input('media_title');
                $media->media_type = $request->input('media_type');
                $media->news_hyperlink = $request->input('news_hyperlink');
                $media->isFeatured = $isFeatured;
                $media->save();

                if ($request->hasFile('image')) {
                    if ($media->image && Storage::disk('public')->exists('media/'.$media->image->getRawOriginal('path'))) {
                        Storage::disk('public')->delete('media/'.$media->image->getRawOriginal('path'));
                    }

                    $imageFile = $request->file('image');
                    $sanitizedName = Str::slug($media->media_title).'-'.uniqid().'.'.ImageOptimizer::extension($imageFile);
                    ImageOptimizer::optimizeAndStore($imageFile, 'media', $sanitizedName, 'public', 1200, 80);

                    if ($media->image) {
                        $media->image->path = $sanitizedName;
                        $media->image->save();
                    } else {
                        $image = new Image;
                        $image->path = $sanitizedName;
                        $image->project()->associate($media);
                        $image->save();
                    }
                }
            });

            return redirect()->back()->with('success', 'Operation Successful');
        } catch (\Exception $e) {
            return redirect()->back()->with('error', 'Operation Failed: '.$e->getMessage());
        }
    }

    public function destroyMedia(Request $request)
    {
        try {
            DB::transaction(function () use ($request) {
                $item = MediaCoverage::findOrFail($request->input('media_item_id'));

                if ($item->image && Storage::disk('public')->exists(path: 'media'.'/'.$item->image->getRawOriginal('path'))) {
                    Storage::disk('public')->delete('media'.'/'.$item->image->getRawOriginal('path'));
                }

                $item->delete();

            });

            return redirect()->back()->with('success', 'Operation Successful');
        } catch (\Exception $e) {
            return redirect()->back()->with('error', 'Operation Failed: '.$e->getMessage());
        }
    }

    public function saveGallery(Request $request)
    {
        $request->validate([
            'gallery_type' => 'required|exists:galleries,id',
            'media_type' => 'required|in:1,2',
            'title' => ['required', 'string', FieldLimits::max('gallery.title')],
            'description' => ['nullable', 'string', FieldLimits::max('gallery.description')],
            'gallery_content' => $request->input('media_type') == '1'
                ? 'required|file|mimes:webp|max:300'
                : 'required|file|mimes:mp4,mov,avi|max:51200',
        ], [
            'gallery_type.required' => 'Please select a gallery type.',
            'gallery_type.exists' => 'The selected gallery type is invalid.',
            'media_type.required' => 'Please select a media type.',
            'media_type.in' => 'The selected media type is invalid.',
            'title.required' => 'Please enter a title.',
            'title.max' => 'Title must not exceed '.FieldLimits::get('gallery.title').' characters.',
            'description.max' => 'Description must not exceed '.FieldLimits::get('gallery.description').' characters.',
            'gallery_content.mimes' => $request->input('media_type') == '1'
                ? 'Only WEBP images are allowed.'
                : 'Only MP4, MOV, or AVI video files are allowed.',
            'gallery_content.max' => $request->input('media_type') == '1'
                ? 'Maximum allowed image size is 300KB.'
                : 'Maximum allowed video size is 50MB.',
        ]);

        try {
            DB::transaction(function () use ($request) {
                if ($request->hasFile('gallery_content')) {
                    $imageFile = $request->file('gallery_content');
                    $sanitizedName = uniqid().'.'.$imageFile->getClientOriginalExtension();

                    if ($request->input('media_type') == '1') {
                        $storagePath = match ($request->input('gallery_type')) {
                            '1' => 'gallery/project-handover',
                            '2' => 'gallery/project-inauguration',
                            '3' => 'gallery/construction-images',
                            '4' => 'gallery/event-activity',
                            default => 'properties/projectImages',
                        };
                        $sanitizedName = pathinfo($sanitizedName, PATHINFO_FILENAME).'.'.ImageOptimizer::extension($imageFile);
                        ImageOptimizer::optimizeAndStore($imageFile, $storagePath, $sanitizedName, 'public', 1920, 80);

                        $image = new Image;
                        $image->path = $sanitizedName;
                        $image->title = $request->input('title');
                        $image->description = $request->input('description');
                        $image->gallery()->associate(Gallery::findOrFail($request->input('gallery_type')));
                        $image->save();
                    } else {

                        $storagePath = match ($request->input('gallery_type')) {
                            '1' => 'video/project-handover',
                            '2' => 'video/project-inauguration',
                            '3' => 'video/construction-images',
                            '4' => 'video/event-activity',
                            default => 'properties/projectImages',
                        };
                        $imageFile->storeAs($storagePath, $sanitizedName, 'public');

                        $video = new Video;
                        $video->path = $sanitizedName;
                        $video->title = $request->input('title');
                        $video->description = $request->input('description');
                        $video->gallery()->associate(Gallery::findOrFail($request->input('gallery_type')));
                        $video->save();
                    }
                }
            });

            return redirect()->back()->with('success', 'Operation Successful');
        } catch (\Exception $e) {
            return redirect()->back()->with('error', 'Operation Failed: '.$e->getMessage());
        }
    }

    public function destroyGallery(Request $request)
    {
        try {
            DB::transaction(function () use ($request) {
                if ($request->input('media_type') == '1') {
                    $image = Image::findOrFail($request->input('gallery_item_id'));
                    $storagePath = match ($image->gallery?->id) {
                        1 => 'gallery/project-handover',
                        2 => 'gallery/project-inauguration',
                        3 => 'gallery/construction-images',
                        4 => 'gallery/event-activity',
                        default => 'gallery/trash',
                    };

                    if (Storage::disk('public')->exists(path: $storagePath.'/'.$image->getRawOriginal('path'))) {
                        Storage::disk('public')->delete($storagePath.'/'.$image->getRawOriginal('path'));
                    }

                    $image->delete();

                } else {
                    $video = Video::findOrFail($request->input('gallery_item_id'));
                    $storagePath = match ($video->gallery?->id) {
                        1 => 'video/project-handover',
                        2 => 'video/project-inauguration',
                        3 => 'video/construction-images',
                        4 => 'video/event-activity',
                        default => 'video/trash',
                    };

                    if (Storage::disk('public')->exists(path: $storagePath.'/'.$video->getRawOriginal('path'))) {
                        Storage::disk('public')->delete($storagePath.'/'.$video->getRawOriginal('path'));
                    }

                    $video->delete();
                }
            });

            return redirect()->back()->with('success', 'Operation Successful');
        } catch (\Exception $e) {
            return redirect()->back()->with('error', 'Operation Failed: '.$e->getMessage());
        }
    }

    public function savePopup(Request $request)
    {
        $request->validate([
            'image' => 'nullable|file|mimes:webp',
        ]);

        try {
            DB::transaction(function () use ($request) {

                $popup = Popup::findOrFail(1);
                $popup->isEnabled = $request->input('isEnabled') ?? false;
                $popup->save();

                if ($request->hasFile('image')) {
                    $imageFile = $request->file('image');
                    $previousImage = $popup->getRawOriginal('imagePath');

                    $sanitizedName = 'popup-'.time().'-'.Str::random(8).'.'.ImageOptimizer::extension($imageFile);
                    if (! ImageOptimizer::optimizeAndStore($imageFile, 'popup', $sanitizedName, 'public', 1200, 80)) {
                        throw new \RuntimeException("Failed to store popup image: {$sanitizedName}");
                    }

                    if ($previousImage && Storage::disk('public')->exists('popup/'.$previousImage)) {
                        Storage::disk('public')->delete('popup/'.$previousImage);
                    }

                    $popup->imagePath = $sanitizedName;
                    $popup->save();
                }
            });

            return redirect()->back()->with('success', 'Operation Successful');
        } catch (\Exception $e) {
            return redirect()->back()->with('error', 'Operation Failed: '.$e->getMessage());
        }
    }

    public function settingsIndex()
    {
        return Inertia::render('cms/settings/Index', [
            'settings' => SiteSetting::firstOrCreate(['id' => 1]),
            'admin' => [
                'email' => auth()->user()->email,
            ],
        ]);
    }

    public function updateSettings(Request $request)
    {
        $request->validate([
            'header_phone' => ['nullable', 'string', FieldLimits::max('settings.phone')],
            'footer_phone' => ['nullable', 'string', FieldLimits::max('settings.phone')],
            'footer_email' => ['nullable', 'email', FieldLimits::max('settings.email')],
            'whatsapp_number' => ['nullable', 'string', FieldLimits::max('settings.phone')],
            'messenger_link' => ['nullable', 'string', FieldLimits::max('settings.messenger_link')],
            'trade_license_number' => ['nullable', 'string', FieldLimits::max('settings.trade_license')],
        ]);

        $settings = SiteSetting::firstOrCreate(['id' => 1]);
        $settings->update($request->only([
            'header_phone',
            'footer_phone',
            'footer_email',
            'whatsapp_number',
            'messenger_link',
            'trade_license_number',
        ]));

        return redirect()->route('settings-index')->with('success', 'Operation Successful');
    }

    public function updateAdminCredentials(Request $request)
    {
        $user = $request->user();

        $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
            'email' => ['required', 'string', 'email', FieldLimits::max('settings.email'), Rule::unique('users', 'email')->ignore($user->id)],
            'password' => ['nullable', 'string', 'confirmed', Password::min(8)->letters()->numbers()],
        ]);

        $user->email = $request->input('email');

        if ($request->filled('password')) {
            $user->password = $request->input('password');
        }

        $user->save();

        return redirect()->route('settings-index')->with('success', 'Login credentials updated successfully.');
    }

    public function legalPagesIndex()
    {
        return Inertia::render('cms/legal/Index', [
            'pages' => LegalPage::whereIn('slug', LegalPage::SLUGS)
                ->get()
                ->sortBy(fn ($page) => array_search($page->slug, LegalPage::SLUGS))
                ->values(),
        ]);
    }

    public function updateLegalPage(Request $request, string $slug)
    {
        abort_unless(in_array($slug, LegalPage::SLUGS, true), 404);

        $request->validate([
            'title' => ['required', 'string', FieldLimits::max('legal.title')],
            'content' => ['required', 'string', 'max:100000'],
        ]);

        $content = RichTextSanitizer::clean($request->input('content'));

        if (RichTextSanitizer::isBlank($content)) {
            throw ValidationException::withMessages([
                'content' => 'The content field is required.',
            ]);
        }

        LegalPage::updateOrCreate(
            ['slug' => $slug],
            ['title' => $request->input('title'), 'content' => $content]
        );

        return redirect()->back()->with('success', 'Operation Successful');
    }

    public function pageContentIndex()
    {
        $sections = [];

        foreach (PageContent::KEYS as $key) {
            $sections[$key] = PageContent::get($key);
        }

        foreach (PageContent::ABOUT_IMAGES as $field => $prefix) {
            $image = $sections['about_page'][$field] ?? null;
            $sections['about_page'][$field.'_url'] = $image ? asset('storage/about/'.$image) : null;
        }

        return Inertia::render('cms/page-content/Index', [
            'sections' => $sections,
            // Built-in titles/descriptions, shown as placeholders for empty SEO fields.
            'seoPages' => Seo::PAGES,
            'seoLimits' => ['title' => Seo::TITLE_MAX, 'description' => Seo::DESCRIPTION_MAX],
        ]);
    }

    public function updatePageContent(Request $request, string $key)
    {
        abort_unless(in_array($key, PageContent::KEYS, true), 404);

        $text = ['required', 'string', FieldLimits::max('page.text')];
        $long = ['required', 'string', FieldLimits::max('page.long')];

        $rules = match ($key) {
            'company_stats' => [
                'stats' => ['required', 'array', 'size:4'],
                'stats.*.value' => ['required', 'string', FieldLimits::max('page.stat_value')],
                'stats.*.label' => ['required', 'string', FieldLimits::max('page.stat_label')],
                'search_stats' => ['required', 'array', 'size:4'],
                'search_stats.*.value' => ['required', 'string', FieldLimits::max('page.stat_value')],
                'search_stats.*.label' => ['required', 'string', FieldLimits::max('page.stat_label')],
            ],
            'about_page' => [
                'hero_title' => $text,
                'hero_subtitle' => $long,
                'hero_credentials' => ['nullable', 'string', FieldLimits::max('page.text')],
                'hero_image_file' => ['nullable', 'image', 'mimes:jpeg,jpg,png,webp', 'max:4096'],
                'story_image_file' => ['nullable', 'image', 'mimes:jpeg,jpg,png,webp', 'max:4096'],
                'story_heading' => $text,
                'story_paragraphs' => ['required', 'array', 'size:2'],
                'story_paragraphs.*' => $long,
                'years_value' => ['required', 'string', FieldLimits::max('page.stat_value')],
                'years_label' => ['required', 'string', FieldLimits::max('page.stat_label')],
                'values_heading' => $text,
                'values_intro' => $long,
                'values' => ['required', 'array', 'size:3'],
                'values.*.title' => $text,
                'values.*.description' => $long,
                'md_title' => $text,
                'md_name' => ['nullable', 'string', FieldLimits::max('page.text')],
                'md_summary' => $long,
                'md_image_file' => ['nullable', 'image', 'mimes:jpeg,jpg,png,webp', 'max:4096'],
                'cta_heading' => $text,
                'cta_text' => $long,
                'md_message_heading' => ['nullable', 'string', FieldLimits::max('page.md_message_heading')],
                'md_message_greeting' => ['nullable', 'string', FieldLimits::max('page.text')],
                'md_message_body' => ['nullable', 'string', FieldLimits::max('page.md_message_body')],
                'md_message_signoff' => ['nullable', 'string', FieldLimits::max('page.md_message_signoff')],
            ],
            'seo' => collect(Seo::PAGES)->keys()->flatMap(fn (string $page) => [
                $page => ['nullable', 'array'],
                "{$page}.title" => ['nullable', 'string', FieldLimits::max('page.seo_title')],
                "{$page}.description" => ['nullable', 'string', FieldLimits::max('page.seo_description')],
            ])->all(),
            'home_about' => [
                'hero_headline' => ['nullable', 'string', FieldLimits::max('page.hero_headline')],
                'heading' => $text,
                'intro' => $long,
                'services' => ['required', 'array', 'size:4'],
                'services.*.title' => $text,
                'services.*.description' => $long,
                'why_heading' => $text,
                'why_text' => $long,
                'features' => ['required', 'array', 'size:4'],
                'features.*.stat' => ['required', 'string', FieldLimits::max('page.feature_stat')],
                'features.*.title' => $text,
                'features.*.description' => $long,
                'cta_heading' => $text,
                'cta_text' => $long,
            ],
        };

        $validated = $request->validate($rules);
        unset($validated['md_image_file'], $validated['hero_image_file'], $validated['story_image_file']);

        $section = PageContent::firstOrNew(['key' => $key]);

        if ($key === 'seo') {
            // Blank fields fall back to the built-in defaults in Seo::PAGES.
            $validated = collect(Seo::PAGES)->keys()->mapWithKeys(fn (string $page) => [$page => [
                'title' => trim($validated[$page]['title'] ?? ''),
                'description' => trim($validated[$page]['description'] ?? ''),
            ]])->all();
        }

        if ($key === 'home_about') {
            $validated['hero_headline'] = trim($validated['hero_headline'] ?? '');
        }

        if ($key === 'about_page') {
            $validated['md_name'] = $validated['md_name'] ?? '';
            $validated['hero_credentials'] = $validated['hero_credentials'] ?? '';
            foreach (['md_message_heading', 'md_message_greeting', 'md_message_body', 'md_message_signoff'] as $field) {
                $validated[$field] = trim($validated[$field] ?? '');
            }

            // MD photo, hero background and Our Story image: keep the current file unless a new one is uploaded.
            foreach (PageContent::ABOUT_IMAGES as $field => $prefix) {
                $previousImage = $section->content[$field] ?? null;
                $validated[$field] = $previousImage;

                if ($request->hasFile($field.'_file')) {
                    $file = $request->file($field.'_file');
                    $filename = $prefix.'-'.time().'.'.ImageOptimizer::extension($file);
                    ImageOptimizer::optimizeAndStore($file, 'about', $filename, 'public', $field === 'hero_image' ? 1920 : 1200);
                    $validated[$field] = $filename;

                    if ($previousImage) {
                        Storage::disk('public')->delete('about/'.$previousImage);
                    }
                }
            }
        }

        $section->content = $validated;
        $section->save();

        return redirect()->back()->with('success', 'Operation Successful');
    }

    public function testimonialIndex()
    {
        return Inertia::render('cms/testimonial/Index', [
            'testimonials' => Testimonial::orderBy('id')->get(),
        ]);
    }

    public function storeTestimonial(Request $request)
    {
        $request->validate([
            'name' => ['required', 'string', FieldLimits::max('testimonial.name')],
            'role' => ['nullable', 'string', FieldLimits::max('testimonial.role')],
            'company' => ['nullable', 'string', FieldLimits::max('testimonial.company')],
            'rating' => 'required|integer|min:1|max:5',
            'quote' => ['required', 'string', FieldLimits::max('testimonial.quote')],
            'property_type' => ['nullable', 'string', FieldLimits::max('testimonial.property_type')],
            'image' => 'nullable|file|mimes:webp',
        ]);

        try {
            DB::transaction(function () use ($request) {
                $testimonial = new Testimonial($request->only([
                    'name', 'role', 'company', 'rating', 'quote', 'property_type',
                ]));
                $testimonial->save();

                if ($request->hasFile('image')) {
                    $imageFile = $request->file('image');
                    $sanitizedName = 'testimonial-'.$testimonial->id.'-'.time().'-'.Str::random(8).'.'.ImageOptimizer::extension($imageFile);

                    if (! ImageOptimizer::optimizeAndStore($imageFile, 'testimonials', $sanitizedName, 'public', 600, 80)) {
                        throw new \RuntimeException("Failed to store testimonial image: {$sanitizedName}");
                    }

                    $testimonial->image = $sanitizedName;
                    $testimonial->save();
                }
            });

            return redirect()->route('testimonial-index')->with('success', 'Operation Successful');
        } catch (\Exception $e) {
            return redirect()->route('testimonial-index')->with('error', 'Operation Failed: '.$e->getMessage());
        }
    }

    public function updateTestimonial(Request $request)
    {
        $request->validate([
            'testimonial_id' => 'required|exists:testimonials,id',
            'name' => ['required', 'string', FieldLimits::max('testimonial.name')],
            'role' => ['nullable', 'string', FieldLimits::max('testimonial.role')],
            'company' => ['nullable', 'string', FieldLimits::max('testimonial.company')],
            'rating' => 'required|integer|min:1|max:5',
            'quote' => ['required', 'string', FieldLimits::max('testimonial.quote')],
            'property_type' => ['nullable', 'string', FieldLimits::max('testimonial.property_type')],
            'image' => 'nullable|file|mimes:webp',
        ]);

        try {
            DB::transaction(function () use ($request) {
                $testimonial = Testimonial::findOrFail($request->input('testimonial_id'));
                $testimonial->fill($request->only([
                    'name', 'role', 'company', 'rating', 'quote', 'property_type',
                ]));
                $testimonial->save();

                if ($request->hasFile('image')) {
                    $imageFile = $request->file('image');
                    $previousImage = $testimonial->getRawOriginal('image');

                    $sanitizedName = 'testimonial-'.$testimonial->id.'-'.time().'-'.Str::random(8).'.'.ImageOptimizer::extension($imageFile);
                    if (! ImageOptimizer::optimizeAndStore($imageFile, 'testimonials', $sanitizedName, 'public', 600, 80)) {
                        throw new \RuntimeException("Failed to store testimonial image: {$sanitizedName}");
                    }

                    if ($previousImage && ! str_starts_with($previousImage, 'http')) {
                        Storage::disk('public')->delete('testimonials/'.$previousImage);
                    }

                    $testimonial->image = $sanitizedName;
                    $testimonial->save();
                }
            });

            return redirect()->route('testimonial-index')->with('success', 'Operation Successful');
        } catch (\Exception $e) {
            return redirect()->route('testimonial-index')->with('error', 'Operation Failed: '.$e->getMessage());
        }
    }

    public function destroyTestimonial(Request $request)
    {
        $request->validate([
            'testimonial_id' => 'required|exists:testimonials,id',
        ]);

        try {
            DB::transaction(function () use ($request) {
                $testimonial = Testimonial::findOrFail($request->input('testimonial_id'));
                $previousImage = $testimonial->getRawOriginal('image');

                if ($previousImage && ! str_starts_with($previousImage, 'http')) {
                    Storage::disk('public')->delete('testimonials/'.$previousImage);
                }

                $testimonial->delete();
            });

            return redirect()->route('testimonial-index')->with('success', 'Operation Successful');
        } catch (\Exception $e) {
            return redirect()->route('testimonial-index')->with('error', 'Operation Failed: '.$e->getMessage());
        }
    }

    public function facilityAdd()
    {
        return Inertia::render('cms/facility/Add', [
            'facilities' => Facility::orderBy('name')->get(),
        ]);
    }

    public function facilityStore(Request $request)
    {
        $request->validate([
            'name' => ['required', 'string', FieldLimits::max('facility.name')],
        ]);

        Facility::create(['name' => $request->name]);

        return redirect()->route('facility-add')
            ->with('success', 'Facility added successfully.');
    }

    public function facilityManage(Request $request)
    {
        $search = $this->manageSearch($request);
        $editId = $this->manageEditId($request);

        $facilities = Facility::query()
            ->select('id', 'name')
            ->withCount('projects')
            ->when($search !== '', fn ($query) => $query->where('name', 'like', "%{$search}%"))
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(self::MANAGE_PER_PAGE)
            ->withQueryString();

        if ($redirect = $this->redirectPastLastPage($facilities)) {
            return $redirect;
        }

        return Inertia::render('cms/facility/Manage', [
            'facilities' => $facilities,
            'filters' => ['search' => $search, 'edit' => $editId],
            'editing' => $editId ? Facility::select('id', 'name', 'updated_at')->find($editId) : null,
        ]);
    }

    public function facilityUpdateStore(Request $request)
    {
        $request->validate([
            'id' => 'required|exists:facilities,id',
            'name' => ['required', 'string', FieldLimits::max('facility.name')],
        ]);

        Facility::findOrFail($request->id)->update(['name' => $request->name]);

        return redirect()->back()
            ->with('success', 'Facility updated successfully.');
    }

    public function facilityDestroy(Request $request)
    {
        $request->validate([
            'id' => 'required|exists:facilities,id',
        ]);

        Facility::findOrFail($request->id)->delete();

        return redirect()->back()
            ->with('success', 'Facility deleted successfully.');
    }

    // ═══════════════════════════════════════════════════════════════
    // TAG CONFIG
    // ═══════════════════════════════════════════════════════════════

    public function tagAdd()
    {
        return Inertia::render('cms/tag/Add', [
            'tags' => Tag::orderBy('name')->get(),
        ]);
    }

    public function tagStore(Request $request)
    {
        $request->validate([
            'name' => ['required', 'string', FieldLimits::max('tag.name'), 'unique:tags,name'],
            'description' => ['nullable', 'string', FieldLimits::max('tag.description')],
        ]);

        Tag::create([
            'name' => $request->name,
            'description' => $request->description,
        ]);

        return redirect()->route('tag-add')
            ->with('success', 'Tag added successfully.');
    }

    public function tagManage(Request $request)
    {
        $search = $this->manageSearch($request);
        $editId = $this->manageEditId($request);

        $tags = Tag::query()
            ->select('id', 'name', 'description')
            ->withCount('projects')
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('name', 'like', "%{$search}%")
                ->orWhere('description', 'like', "%{$search}%")))
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(self::MANAGE_PER_PAGE)
            ->withQueryString();

        if ($redirect = $this->redirectPastLastPage($tags)) {
            return $redirect;
        }

        return Inertia::render('cms/tag/Manage', [
            'tags' => $tags,
            'filters' => ['search' => $search, 'edit' => $editId],
            'editing' => $editId ? Tag::select('id', 'name', 'description', 'updated_at')->find($editId) : null,
        ]);
    }

    public function tagUpdateStore(Request $request)
    {
        $request->validate([
            'id' => 'required|exists:tags,id',
            'name' => ['required', 'string', FieldLimits::max('tag.name'), 'unique:tags,name,'.$request->id],
            'description' => ['nullable', 'string', FieldLimits::max('tag.description')],
        ]);

        Tag::findOrFail($request->id)->update([
            'name' => $request->name,
            'description' => $request->description,
        ]);

        return redirect()->back()
            ->with('success', 'Tag updated successfully.');
    }

    public function tagDestroy(Request $request)
    {
        $request->validate([
            'id' => 'required|exists:tags,id',
        ]);

        Tag::findOrFail($request->id)->delete();

        return redirect()->back()
            ->with('success', 'Tag deleted successfully.');
    }

    public function feedbackIndex()
    {
        $feedbacks = Contact::latest()->paginate(5);

        return inertia('cms/contact/Feedback', [
            'feedbacks' => $feedbacks,
        ]);
    }

    public function feedbackDownload(Request $request)
    {
        $request->validate([
            'from' => 'required|date',
            'to' => 'required|date|after_or_equal:from',
        ]);

        $from = Carbon::parse($request->from)->startOfDay();
        $to = Carbon::parse($request->to)->endOfDay();

        $rows = Contact::whereBetween('created_at', [$from, $to])
            ->orderBy('created_at', 'desc')
            ->get(['id', 'name', 'email', 'phone', 'message', 'created_at']);

        // ── Build spreadsheet with PhpSpreadsheet (no extra package needed) ──
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Feedback');

        // Header row
        $headers = ['#', 'Name', 'Email', 'Phone', 'Message', 'Submitted At'];
        foreach ($headers as $col => $header) {
            $cell = chr(65 + $col).'1';
            $sheet->setCellValue($cell, $header);
            $sheet->getStyle($cell)->getFont()->setBold(true);
        }

        // Data rows
        foreach ($rows as $i => $row) {
            $r = $i + 2;
            $sheet->setCellValue("A{$r}", $i + 1);
            $sheet->setCellValue("B{$r}", $row->name);
            $sheet->setCellValue("C{$r}", $row->email);
            $sheet->setCellValue("D{$r}", $row->phone);
            $sheet->setCellValue("E{$r}", $row->message);
            $sheet->setCellValue("F{$r}", $row->created_at->format('d M Y, h:i A'));
        }

        // Auto-size columns
        foreach (range('A', 'F') as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $filename = 'feedback_'.$request->from.'_to_'.$request->to.'.xlsx';

        $writer = new Xlsx($spreadsheet);

        return response()->streamDownload(function () use ($writer) {
            $writer->save('php://output');
        }, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }
}

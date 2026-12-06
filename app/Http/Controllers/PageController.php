<?php

namespace App\Http\Controllers;

use App\Models\Config\Facility;
use App\Models\Config\LegalPage;
use App\Models\Config\Location;
use App\Models\Config\PageContent;
use App\Models\Config\ProjectType;
use App\Models\Config\Tag;
use App\Models\Inquiry\Contact;
use App\Models\Properties\Project;
use App\Models\Releases\MediaCoverage;
use App\Models\Visual\Carousel;
use App\Models\Visual\Gallery;
use App\Models\Visual\Testimonial;
use App\Services\FieldLimits;
use App\Services\Seo;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class PageController extends Controller
{
    public function home()
    {
        $carousels = Carousel::with('project:id,name,slug')->select('id', 'property_name', 'description', 'image', 'project_id')->get();
        // Home search: only districts that have at least one property.
        $locations = Location::select('id', 'name')->has('projects')->orderBy('name')->get();
        $projectTypes = ProjectType::select('id', 'name')->get();
        $tags = Tag::select('id', 'name')->get();
        $projects = Project::with('projectType', 'tags', 'details', 'image', 'location')->where('isFeatured', true)->where('project_type_id', '!=', 4)->select('id', 'name', 'address', 'floors', 'size', 'project_id', 'project_type_id', 'location_id', 'slug')->get();
        $testimonials = Testimonial::orderBy('id')->get();

        return Inertia::render('Home', ['carousels' => $carousels, 'locations' => $locations, 'projectTypes' => $projectTypes, 'tags' => $tags, 'projects' => $projects, 'testimonials' => $testimonials, 'homeAbout' => PageContent::get('home_about'), 'companyStats' => PageContent::get('company_stats'), 'seo' => Seo::page('home')]);
    }

    public function about()
    {
        $content = PageContent::get('about_page');
        foreach (PageContent::ABOUT_IMAGES as $field => $prefix) {
            $content[$field.'_url'] = ! empty($content[$field])
                ? asset('storage/about/'.$content[$field])
                : null;
        }

        return Inertia::render('About', [
            'content' => $content,
            'companyStats' => PageContent::get('company_stats'),
            'seo' => Seo::page('about'),
        ]);
    }

    public function services()
    {
        return Inertia::render('Services', ['seo' => Seo::page('services')]);
    }

    public function contact()
    {
        return Inertia::render('Contact', ['seo' => Seo::page('contact')]);
    }

    public function directors()
    {
        return Inertia::render('Directors', ['seo' => Seo::page('directors')]);
    }

    public function directorDetails($id)
    {
        return Inertia::render('DirectorDetails', [
            'id' => $id,
            'seo' => Seo::page('directors', ['title' => 'Director']),
        ]);
    }

    public function managingDirector()
    {
        $content = PageContent::get('about_page');

        // Name, designation and photo are shared with the About page's Management card;
        // empty values fall back to the page's built-in defaults on the front end.
        return Inertia::render('ManagingDirector', [
            'mdName' => $content['md_name'] ?? '',
            'md' => [
                'title' => $content['md_title'] ?? '',
                'image_url' => ! empty($content['md_image']) ? asset('storage/about/'.$content['md_image']) : null,
                'heading' => $content['md_message_heading'] ?? '',
                'greeting' => $content['md_message_greeting'] ?? '',
                'body' => $content['md_message_body'] ?? '',
                'signoff' => $content['md_message_signoff'] ?? '',
            ],
            'seo' => Seo::page('managing_director', ! empty($content['md_image']) ? ['image' => asset('storage/about/'.$content['md_image'])] : []),
        ]);
    }

    public function media()
    {
        $contents = MediaCoverage::with('image')->select('id', 'media_title', 'media_type', 'news_hyperlink', 'isFeatured', DB::raw('DATE(created_at) as created_date'))->get();

        return Inertia::render('Media', ['contents' => $contents, 'seo' => Seo::page('media')]);
    }

    public function gallery()
    {
        $galleries = Gallery::with('images', 'videos')->select('id', 'type')->get();

        return Inertia::render('Gallery', ['galleries' => $galleries, 'seo' => Seo::page('gallery')]);
    }

    public function properties(Request $request)
    {
        $projectTypes = ProjectType::select('id', 'name')->get();
        // Upcoming first, then Ongoing, then Handover, newest first within each group.
        // The front end only filters this list per tab, so each tab inherits the
        // newest-first order. sortBy is stable, so the created_at order survives the grouping.
        $statusOrder = ['Upcoming' => 0, 'Ongoing' => 1, 'Handover' => 2];
        $projects = Project::with('projectType', 'tags', 'details', 'image', 'location')
            ->select('id', 'name', 'address', 'floors', 'size', 'project_id', 'project_type_id', 'location_id', 'slug')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get()
            ->sortBy(fn (Project $project) => $statusOrder[$project->projectType?->name] ?? count($statusOrder))
            ->values();

        // /properties, /upcoming, /ongoing and /handover share this page; each gets its own title and description.
        $seoKey = match ($request->route()?->getName()) {
            'upcoming-properties' => 'upcoming',
            'ongoing-properties' => 'ongoing',
            'handover-properties' => 'handover',
            default => 'properties',
        };

        return Inertia::render('Properties', ['projects' => $projects, 'projectTypes' => $projectTypes, 'seo' => Seo::page($seoKey)]);
    }

    public function propertyDetails(Project $project)
    {
        // projectType decides the "Ready to Move" badge (Handover projects).
        $projectDetails = Project::with('tags', 'details', 'projectImages', 'facilities', 'location', 'projectType:id,name')->where('id', $project->id)->first();

        return Inertia::render('PropertyDetails', [
            'projectDetails' => $projectDetails,
            'allFacilities' => Facility::select('id', 'name')->orderBy('name')->get(),
            'seo' => Seo::project($projectDetails),
        ]);
    }

    public function hotelDetails(Project $project)
    {
        // Ensure this is a hotel/resort project
        abort_unless($project->project_type_id === 4, 404);

        $projectDetails = Project::with('tags', 'details', 'projectImages', 'facilities', 'location')
            ->where('id', $project->id)
            ->first();

        return Inertia::render('HotelDetails', [
            'projectDetails' => $projectDetails,
            'allFacilities' => Facility::select('id', 'name')->orderBy('name')->get(),
            'seo' => Seo::project($projectDetails),
        ]);
    }

    public function storeContact(Request $request)
    {
        $request->validate([
            'name' => ['required', 'string', FieldLimits::max('contact.name')],
            'email' => ['required', 'email', FieldLimits::max('contact.email')],
            'phone' => ['required', 'string', FieldLimits::max('contact.phone')],
            'message' => ['required', 'string', FieldLimits::max('contact.message')],
        ]);

        Contact::create($request->only('name', 'email', 'phone', 'message'));

        // Returning back with no redirect keeps Inertia on the same page.
        // The React component handles the success popup itself.
        return back();
    }

    public function privacyPolicy()
    {
        return $this->legalPage('privacy-policy', 'PrivacyPolicy');
    }

    public function termsOfService()
    {
        return $this->legalPage('terms-of-service', 'TermsOfService');
    }

    public function refundPolicy()
    {
        return $this->legalPage('refund-policy', 'RefundPolicy');
    }

    private function legalPage(string $slug, string $component)
    {
        $page = LegalPage::where('slug', $slug)->firstOrFail();

        return Inertia::render($component, [
            'title' => $page->title,
            'content' => $page->content,
            'seo' => Seo::page($slug, ['title' => $page->title, 'description' => $page->content]),
        ]);
    }
}

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    @php($seo = $page['props']['seo'] ?? null)
    @if ($seo)
        {{-- Mirrors resources/js/components/Seo.tsx: same tags and `inertia` keys, so the client takes them over without duplicates. --}}
        <title inertia>{{ $seo['full_title'] }}</title>
        <meta name="robots" content="{{ $seo['robots'] }}" inertia="robots">
        @if ($seo['description'])
            <meta name="description" content="{{ $seo['description'] }}" inertia="description">
        @endif
        <link rel="canonical" href="{{ $seo['canonical'] }}" inertia="canonical">
        <meta property="og:site_name" content="{{ $seo['site_name'] }}" inertia="og:site_name">
        <meta property="og:type" content="{{ $seo['type'] }}" inertia="og:type">
        <meta property="og:title" content="{{ $seo['full_title'] }}" inertia="og:title">
        @if ($seo['description'])
            <meta property="og:description" content="{{ $seo['description'] }}" inertia="og:description">
        @endif
        <meta property="og:url" content="{{ $seo['canonical'] }}" inertia="og:url">
        @if ($seo['image'])
            <meta property="og:image" content="{{ $seo['image'] }}" inertia="og:image">
        @endif
        <meta name="twitter:card" content="{{ $seo['image'] ? 'summary_large_image' : 'summary' }}" inertia="twitter:card">
        <meta name="twitter:title" content="{{ $seo['full_title'] }}" inertia="twitter:title">
        @if ($seo['description'])
            <meta name="twitter:description" content="{{ $seo['description'] }}" inertia="twitter:description">
        @endif
        @if ($seo['image'])
            <meta name="twitter:image" content="{{ $seo['image'] }}" inertia="twitter:image">
        @endif
        @if (! empty($seo['schema']))
            {{-- JSON_HEX_TAG escapes < and > so text in the data can't close the script tag. --}}
            <script type="application/ld+json" inertia="schema">{!! json_encode($seo['schema'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) !!}</script>
        @endif
    @endif
    {{-- Browsers cache icons for a long time: bump ?v= here and in site.webmanifest when the images change. --}}
    <link rel="icon" href="/favicon.ico?v=2" sizes="any">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2">
    <link rel="manifest" href="/site.webmanifest?v=2">
    @viteReactRefresh
    @routes
    @php($pageFile = file_exists(resource_path("js/pages/{$page['component']}.tsx")) ? "resources/js/pages/{$page['component']}.tsx" : "resources/js/cms/pages/{$page['component']}.tsx")
    {{-- The current page's chunk is listed too, so it downloads alongside app.tsx instead of after it (see app.tsx). --}}
    @vite(['resources/css/app.css', 'resources/js/app.tsx', $pageFile])
    @inertiaHead
</head>
<body>
@inertia
</body>
</html>

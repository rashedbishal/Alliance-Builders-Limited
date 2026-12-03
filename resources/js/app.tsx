import { createInertiaApp } from '@inertiajs/react';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import '../css/app.css';

// Expose React on window so tech-detection tools (e.g. Wappalyzer) can
// identify it — Vite's bundled, minified output has no other detectable
// signature (no data-reactroot, no react*.js script filename).
(window as unknown as { React: typeof React }).React = React;

// Each page is its own chunk, loaded when the page is opened, so visitors
// don't download every page (and the CMS, with its editor) up front.
// app.blade.php preloads the current page's chunk for the first visit.
const pages = import.meta.glob(['./pages/**/*.tsx', './cms/pages/**/*.tsx']);

createInertiaApp({
    resolve: (name) => {
        const page =
            pages[`./pages/${name}.tsx`] ?? pages[`./cms/pages/${name}.tsx`];
        if (!page) {
            throw new Error(`Inertia page not found: ${name}`);
        }

        return page() as never;
    },
    setup({ el, App, props }) {
        createRoot(el).render(<App {...props} />);
    },
});

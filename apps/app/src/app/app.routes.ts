import type { Routes } from '@angular/router';

export const routes: Routes = [
    // Each major section loads in its own chunk. The home page and catalog can load without
    // creating the forms and dialogs in the full examples.
    {
        path: '',
        pathMatch: 'full',
        title: 'iEX UI — Components for Angular',
        loadComponent: () => import('./demo/home-page.component').then((m) => m.HomePageComponent),
    },
    {
        path: 'design-showcase',
        title: 'Design showcase — iEX UI',
        loadComponent: () =>
            import('./demo/design-showcase.component').then((m) => m.DesignShowcaseComponent),
    },
    {
        path: 'create',
        title: 'Create — iEX UI',
        loadComponent: () =>
            import('./demo/create/create-page.component').then((m) => m.CreatePageComponent),
    },
    {
        path: 'typeset',
        title: 'Typeset — iEX UI',
        loadComponent: () =>
            import('./demo/typeset/typeset-page.component').then((m) => m.TypesetPageComponent),
    },
    {
        path: 'components',
        title: 'Components — iEX UI',
        loadComponent: () =>
            import('./demo/catalog-page.component').then((m) => m.CatalogPageComponent),
    },
    {
        path: 'components/:component',
        loadComponent: () =>
            import('./demo/component-page.component').then((m) => m.ComponentPageComponent),
    },
    { path: 'docs', pathMatch: 'full', redirectTo: 'docs/introduction' },
    {
        path: 'docs/providers',
        title: 'Providers & Configuration — iEX UI',
        loadComponent: () =>
            import('./demo/providers-page.component').then((m) => m.ProvidersPageComponent),
    },
    {
        path: 'docs/changelog',
        title: 'Changelog — iEX UI',
        loadComponent: () =>
            import('./demo/changelog/changelog-page.component').then(
                (m) => m.ChangelogPageComponent,
            ),
    },
    {
        path: 'docs/ui-sdk',
        title: 'UI SDK — iEX UI',
        loadChildren: () =>
            import('./demo/ui-sdk-page.component').then((module) => module.UI_SDK_PAGE_ROUTES),
    },
    {
        path: 'docs/theme-builder',
        title: 'Theme Builder — iEX UI',
        loadComponent: () =>
            import('./demo/theme-builder.component').then((m) => m.ThemeBuilderComponent),
    },
    {
        path: 'docs/:page',
        loadComponent: () => import('./demo/docs-page.component').then((m) => m.DocsPageComponent),
    },
    {
        path: 'examples',
        title: 'Examples — iEX UI',
        loadComponent: () =>
            import('./demo/examples-page.component').then((m) => m.ExamplesPageComponent),
    },
    {
        path: 'foundations',
        title: 'Foundations — iEX UI',
        loadComponent: () =>
            import('./pages/foundations-page.component').then((m) => m.FoundationsPageComponent),
    },
    {
        path: 'forms',
        title: 'Forms — iEX UI',
        loadComponent: () =>
            import('./pages/forms-page.component').then((m) => m.FormsPageComponent),
    },
    {
        path: 'overlays',
        title: 'Overlays — iEX UI',
        loadComponent: () =>
            import('./pages/overlays-page.component').then((m) => m.OverlaysPageComponent),
    },
    {
        path: 'data-display',
        title: 'Data Display — iEX UI',
        loadComponent: () =>
            import('./pages/data-display-page.component').then((m) => m.DataDisplayPageComponent),
    },
    { path: '**', redirectTo: 'components' },
];

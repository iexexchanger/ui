/**
 * Fixed header and documentation sections available to the home page and builders without
 * loading catalog metadata or examples.
 */
export const DEMO_SECTIONS = [
    {
        path: 'foundations',
        title: 'Foundations',
        label: 'Foundations',
        description: 'Buttons, cards, statuses and interface states.',
    },
    {
        path: 'forms',
        title: 'Forms and Input',
        label: 'Forms',
        description: 'Inputs, selection, dates and validation.',
    },
    {
        path: 'overlays',
        title: 'Overlays',
        label: 'Overlays',
        description: 'Dialogs, drawers, menus and notifications.',
    },
    {
        path: 'data-display',
        title: 'Data Display',
        label: 'Data Display',
        description: 'Navigation, lists, messages and content organization.',
    },
] as const;

export const DOC_LINKS = [
    { path: '/docs/introduction', title: 'Introduction' },
    { path: '/components', title: 'Components' },
    { path: '/docs/installation', title: 'Installation' },
    { path: '/docs/providers', title: 'Providers & Configuration' },
    { path: '/docs/changelog', title: 'Changelog' },
    { path: '/docs/theming', title: 'Themes' },
    { path: '/docs/theme-builder', title: 'Theme Builder' },
    { path: '/design-showcase', title: 'Design showcase' },
    { path: '/docs/cli', title: 'CLI and Registry' },
    { path: '/docs/ui-sdk', title: 'UI SDK' },
    { path: '/examples', title: 'All examples' },
] as const;

/** Full-screen tools available through the header and site search. */
export const DESIGN_LINKS = [
    { path: '/typeset', title: 'Typeset' },
    { path: '/create', title: 'Create' },
] as const;

/** Desktop and mobile navigation share the same items in the same order. */
export const MAIN_LINKS = [
    { path: '/', title: 'Home' },
    { path: '/docs/introduction', title: 'Docs' },
    { path: '/components', title: 'Components' },
    { path: '/examples', title: 'Examples' },
    { path: '/docs/theming', title: 'Themes' },
] as const;

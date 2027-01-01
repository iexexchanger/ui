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

const START_LINKS = [
    { path: '/docs/introduction', title: 'Introduction' },
    { path: '/docs/installation', title: 'Installation' },
    { path: '/components', title: 'Components' },
    { path: '/examples', title: 'All examples' },
    { path: '/docs/changelog', title: 'Changelog' },
] as const;

const GUIDE_LINKS = [
    { path: '/docs/cli', title: 'CLI and Registry' },
    { path: '/docs/providers', title: 'Providers & Configuration' },
    { path: '/docs/ui-sdk', title: 'UI SDK' },
] as const;

const THEME_LINKS = [
    { path: '/docs/theming', title: 'Themes' },
    { path: '/docs/theme-builder', title: 'Theme Builder' },
    { path: '/design-showcase', title: 'Design showcase' },
] as const;

/**
 * Keep the AI sidebar, search results, page descriptions and text index in sync.
 * Each guide also has a standalone Markdown export at its path with a .md suffix.
 */
export const AI_GUIDES = {
    mcp: {
        path: '/docs/mcp',
        title: 'MCP',
        description:
            'Connect a coding assistant to the local component catalog and preview installations without changing project files.',
    },
    skills: {
        path: '/docs/skills',
        title: 'Skills',
        description:
            'Give a coding assistant project-specific instructions for installing, composing and updating Angular components.',
    },
    registry: {
        path: '/docs/registry',
        title: 'Registry',
        description:
            'Explore the bundled source catalog and connect compatible tools to a static registry.',
    },
    llms: {
        path: '/docs/llms',
        title: 'llms.txt',
        description:
            'Find individual guides, component APIs and the full documentation in plain text and Markdown.',
    },
} as const;

const aiLinks = Object.values(AI_GUIDES);
export const DOC_GROUPS = [
    { title: 'Getting started', links: START_LINKS },
    { title: 'Guides', links: GUIDE_LINKS },
    { title: 'Design', links: THEME_LINKS },
    { title: 'AI', links: aiLinks },
] as const;
export const DOC_LINKS = [...START_LINKS, ...GUIDE_LINKS, ...THEME_LINKS, ...aiLinks] as const;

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

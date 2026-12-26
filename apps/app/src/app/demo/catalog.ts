import { COMPONENT_CATALOG } from '../component-catalog.generated';
import { DEMO_SECTIONS } from './navigation';

export { DEMO_SECTIONS, DESIGN_LINKS, DOC_LINKS, MAIN_LINKS } from './navigation';

/**
 * Component metadata for navigation, local search, and lazy example loading. The reference
 * generator supplies paths and selectors.
 */
export interface ComponentCatalogEntry {
    readonly name: string;
    readonly title: string;
    readonly description: string;
    readonly section: string;
    readonly parts: number;
    readonly selectors: readonly string[];
    readonly aliases: readonly string[];
    readonly alternatives: readonly string[];
    /** Hashed paths keep the catalog, data, and source files on the same version. */
    readonly referenceAsset: string;
    readonly sourceAsset: string;
}

export const CATALOG = COMPONENT_CATALOG;
/** Shared list of new components for the catalog and sidebar badges. */
export const NEW_FAMILIES: ReadonlySet<string> = new Set([
    'onboarding',
    'search-bar',
    'connectivity',
    'media-gallery',
    'wheel-picker',
    'pull-to-refresh',
    'swipe-actions',
    'master-detail',
    'app-shell',
    'aspect-ratio',
    'breadcrumb',
    'chart',
    'color-picker',
    'context-menu',
    'data-table',
    'image-cropper',
    'menubar',
    'native-select',
    'resizable',
    'sidebar',
    'slider',
    'time-input',
    'token-input',
    'tree',
]);

const COMPONENTS_BY_NAME = new Map(CATALOG.map((entry) => [entry.name, entry]));
export const CATALOG_GROUPS = DEMO_SECTIONS.map((section) => ({
    ...section,
    components: CATALOG.filter((entry) => entry.section === section.path),
}));

export function findComponent(name: string | null): ComponentCatalogEntry | undefined {
    return name === null ? undefined : COMPONENTS_BY_NAME.get(name);
}

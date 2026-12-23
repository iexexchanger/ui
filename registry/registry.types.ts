/**
 * Catalog of installable UI source files. The registry publishes a catalog and an index. Each item
 * can also ship as a separate JSON file listing its sources, npm packages, and dependencies on
 * other items.
 */
export interface UiRegistryCatalog {
    /**
     * JSON Schema used to validate the registry.
     */
    readonly $schema: './schema/iex-registry.schema.json';

    /**
     * Package name or registry namespace.
     */
    readonly name: string;

    /**
     * Registry home page.
     */
    readonly homepage: string;

    /**
     * Registry version.
     */
    readonly version: string;

    /**
     * Framework the registry targets.
     */
    readonly framework: 'angular';

    /**
     * All items available in this registry.
     */
    readonly items: readonly UiRegistryCatalogItem[];
}

/**
 * Describes an installable item in the iEX UI registry.
 */
export interface UiRegistryCatalogItem {
    /**
     * Stable identifier, such as base, button, or dialog.
     */
    readonly name: string;

    /**
     * Category used to install the item.
     */
    readonly type: UiRegistryCatalogItemType;

    /**
     * Display name.
     */
    readonly title: string;

    /**
     * Brief description of what the item does.
     */
    readonly description: string;

    /**
     * Files installed with the item.
     */
    readonly files: readonly UiRegistryCatalogFile[];

    /**
     * External npm peer dependencies.
     */
    readonly dependencies: readonly string[];

    /**
     * Other registry items required for installation.
     */
    readonly registryDependencies: readonly string[];

    /**
     * Angular-specific metadata.
     */
    readonly meta?: UiRegistryCatalogItemMeta;
}

/**
 * Categories of installable registry items.
 */
export type UiRegistryCatalogItemType =
    | 'registry:ui'
    | 'registry:component'
    | 'registry:lib'
    | 'registry:style'
    | 'registry:file';

/**
 * Maps a source file to its installation path.
 */
export interface UiRegistryCatalogFile {
    /**
     * Path in the library source tree.
     */
    readonly path: string;

    /**
     * File category in the registry.
     */
    readonly type: UiRegistryCatalogItemType;

    /**
     * Destination path in the consumer's project.
     */
    readonly target: string;
}

/**
 * Angular metadata for an installable item.
 */
export interface UiRegistryCatalogItemMeta {
    /** Search aliases in English and Russian. */
    readonly aliases?: readonly string[];

    /**
     * Related components for comparison. Listing an alternative does not install it or its
     * dependencies.
     */
    readonly alternatives?: readonly string[];

    /**
     * Public entry point for a component or a separately installable utility.
     */
    readonly entrypoint?: `@ui/components/${string}` | `@ui/utils/${string}`;

    /**
     * Angular selectors provided by the item.
     */
    readonly selectors?: readonly string[];

    /**
     * Framework the item targets.
     */
    readonly framework?: 'angular';

    /**
     * Public alias for an independent layer.
     */
    readonly rootAlias?: `@ui/${string}`;

    /**
     * Architectural layer. An integration adds an optional engine when explicitly installed.
     */
    readonly layer?: 'component' | 'core' | 'integration' | 'primitive' | 'styles' | 'utils';
}

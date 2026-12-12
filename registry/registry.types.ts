/**
 * Describes the component inventory and its entry points. The CLI uses this manifest to move
 * components between projects. Angular applications never need it at runtime.
 */
export interface UiRegistry {
    /**
     * Package name on npm or GitHub.
     */
    readonly name: string;

    /**
     * Version from package.json.
     */
    readonly version: string;

    /**
     * Root alias the application uses to import UI code.
     */
    readonly rootAlias: '@ui';

    /**
     * Number of components in the registry.
     */
    readonly componentCount: number;

    /**
     * Components available for installation.
     */
    readonly items: readonly UiRegistryItem[];
}

/**
 * Describes one component in the registry.
 */
export interface UiRegistryItem {
    /**
     * Component directory name, such as button, dialog, or select.
     */
    readonly name: string;

    /**
     * Identifies the entry as a component.
     */
    readonly type: 'component';

    /**
     * Public import path.
     */
    readonly entrypoint: `@ui/components/${string}`;

    /**
     * Angular component and directive selectors in this directory.
     */
    readonly selectors: readonly string[];

    /**
     * Files that make up the component.
     */
    readonly files: readonly UiRegistryFile[];

    /**
     * Peer dependencies imported by this component.
     */
    readonly peerDependencies: readonly string[];

    /**
     * Component summary for the docs and CLI.
     */
    readonly description: string;
}

/**
 * A source file that belongs to a registry entry.
 */
export interface UiRegistryFile {
    /**
     * Path relative to the library root.
     */
    readonly path: string;

    /**
     * How the component uses the file.
     */
    readonly type: UiRegistryFileType;
}

/**
 * Roles a file can play in a component.
 */
export type UiRegistryFileType =
    | 'barrel'
    | 'component'
    | 'directive'
    | 'service'
    | 'types'
    | 'variants'
    | 'test'
    | 'style'
    | 'other';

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
    | 'registry:base'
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
    readonly type: Exclude<UiRegistryCatalogItemType, 'registry:base'>;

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
     * Public entry point for a component.
     */
    readonly entrypoint?: `@ui/components/${string}`;

    /**
     * Angular selectors provided by the item.
     */
    readonly selectors?: readonly string[];

    /**
     * Framework the item targets.
     */
    readonly framework?: 'angular';

    /**
     * Public alias for an independent layer or the entire library.
     */
    readonly rootAlias?: '@ui' | `@ui/${string}`;

    /**
     * Architectural layer. An integration adds an optional engine when explicitly installed.
     */
    readonly layer?: 'base' | 'component' | 'core' | 'integration' | 'primitive' | 'styles' | 'utils';

    /**
     * Marks a compatibility item that only groups dependencies.
     */
    readonly umbrella?: boolean;
}

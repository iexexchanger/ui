/**
 * Validates JSON at runtime without external dependencies. TypeScript cannot check data read from
 * a consumer's files. Collect errors so iex-ui validate reports all problems in one pass.
 */

export type IexUiFramework = 'angular';

/**
 * Selects installed artwork. Applications supply their own Font Awesome definitions through
 * provideUiIcons, so the installer never needs registry credentials or a licensed icon package.
 */
export type IexUiIconMode = 'lucide' | 'fontawesome' | 'both' | 'none';

export type IexUiRegistryItemType =
    | 'registry:ui'
    | 'registry:component'
    | 'registry:lib'
    | 'registry:style'
    | 'registry:file';

export type IexUiRegistryFileType = IexUiRegistryItemType;

/**
 * Describes an Angular installation. Public imports and physical destinations are independent.
 * Components rely on semantic CSS variables, so static themes cannot be installed.
 */
export interface IexUiConfig {
    readonly $schema?: string;
    readonly style: string;
    /**
     * Prefix for application imports such as `@iexui/components/button`. Omit it to use `@ui`.
     * The registry namespace and the directories in `aliases` remain independent.
     */
    readonly importPrefix?: string;
    /**
     * Defaults to Lucide. Both keeps Lucide for unmapped names. Font Awesome and none use
     * package-free control indicators until the application provides an override.
     */
    readonly icons?: IexUiIconMode;
    /**
     * Defaults to true for existing projects. Disable to omit Date Picker's optional parser,
     * public parser export and chrono-node dependency from a new installation.
     */
    readonly naturalDates?: boolean;
    readonly framework: IexUiFramework;
    readonly typescript: true;
    readonly tailwind: {
        readonly css: string;
        /**
         * Requires semantic CSS variables. Passing false cannot turn the theme into a static
         * palette.
         */
        readonly cssVariables: true;
    };
    readonly aliases: {
        readonly ui: string;
        readonly components: string;
        readonly core: string;
        readonly utils: string;
        readonly styles: string;
    };
    readonly registries: Readonly<Record<string, string>>;
}

export interface IexUiRegistry {
    readonly $schema?: string;
    readonly name: string;
    readonly homepage: string;
    readonly version: string;
    readonly framework: IexUiFramework;
    readonly items: readonly IexUiRegistryItem[];
}

export interface IexUiRegistryItem {
    readonly name: string;
    readonly type: IexUiRegistryItemType;
    readonly title: string;
    readonly description: string;
    readonly files: readonly IexUiRegistryFile[];
    readonly dependencies: readonly string[];
    readonly registryDependencies: readonly string[];
    readonly meta?: Readonly<Record<string, unknown>>;
}

export interface IexUiRegistryFile {
    readonly path: string;
    readonly type: IexUiRegistryFileType;
    readonly target: string;
}

export interface ValidationResult {
    readonly ok: boolean;
    readonly errors: readonly string[];
}

type MutableValidation = {
    errors: string[];
};

/**
 * Restricts installation to known UI layers. Optional engines live under integrations and follow
 * the same relative path and alias checks.
 */
const REGISTRY_TARGET_ROOTS = ['components', 'core', 'utils', 'styles', 'integrations'] as const;

/**
 * Rejects fields excluded by the schema's additionalProperties rule.
 * @param context Collected validation errors.
 * @param source Object under review.
 * @param allowedFields Permitted field names.
 * @param path JSON path for diagnostics.
 */
function rejectUnknownFields(
    context: MutableValidation,
    source: Record<string, unknown>,
    allowedFields: readonly string[],
    path: string,
): void {
    const allowed = new Set(allowedFields);

    for (const field of Object.keys(source)) {
        if (!allowed.has(field)) {
            context.errors.push(`${path}.${field} is not allowed`);
        }
    }
}

/**
 * Checks an optional string field against the schema.
 * @param context Collected validation errors.
 * @param source Object under review.
 * @param field Field name.
 * @param path JSON path for diagnostics.
 */
function validateOptionalString(
    context: MutableValidation,
    source: Record<string, unknown>,
    field: string,
    path: string,
): void {
    if (source[field] !== undefined && (typeof source[field] !== 'string' || source[field].trim().length === 0)) {
        context.errors.push(`${path}.${field} must be a non-empty string`);
    }
}

/**
 * Checks for an object record.
 * @param value JSON value.
 * @returns True for a record.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Checks a required string field.
 * @param context Collected validation errors.
 * @param source Object under review.
 * @param field Field name.
 * @param path JSON path for diagnostics.
 */
function requireString(
    context: MutableValidation,
    source: Record<string, unknown>,
    field: string,
    path: string,
): void {
    if (typeof source[field] !== 'string' || source[field].trim().length === 0) {
        context.errors.push(`${path}.${field} must be a non-empty string`);
    }
}

/**
 * Reads a string field after basic validation.
 * @param context Collected validation errors.
 * @param source Object under review.
 * @param field Field name.
 * @param path JSON path for diagnostics.
 * @returns The string or null.
 */
function getRequiredString(
    context: MutableValidation,
    source: Record<string, unknown>,
    field: string,
    path: string,
): string | null {
    requireString(context, source, field, path);

    const value = source[field];

    return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

/**
 * Checks portable, relative POSIX paths before the CLI copies files. Reject absolute paths, dot
 * segments, empty segments, and Windows separators.
 * @param context Collected validation errors.
 * @param value Path value.
 * @param path JSON path for diagnostics.
 * @param allowedRoots Permitted top-level directories.
 */
function validatePortableRelativePath(
    context: MutableValidation,
    value: string | null,
    path: string,
    allowedRoots?: readonly string[],
): void {
    if (value === null) {
        return;
    }

    if (value.startsWith('/') || value.includes('\\') || value.includes(':')) {
        context.errors.push(`${path} must be a portable relative path`);
        return;
    }

    const segments = value.split('/');
    const unsafeSegment = segments.find((segment) => (
        segment.length === 0
        || segment === '.'
        || segment === '..'
    ));

    if (unsafeSegment !== undefined) {
        context.errors.push(`${path} must not contain empty, "." or ".." segments`);
        return;
    }

    if (allowedRoots && (segments.length < 2 || !allowedRoots.includes(segments[0] ?? ''))) {
        context.errors.push(`${path} must start with one of: ${allowedRoots.join(', ')}`);
    }
}

/**
 * Checks an array of strings.
 * @param context Collected validation errors.
 * @param value Field value.
 * @param path JSON path for diagnostics.
 */
function requireStringArray(context: MutableValidation, value: unknown, path: string): void {
    if (
        !Array.isArray(value)
        || value.some((entry) => typeof entry !== 'string' || entry.trim().length === 0)
    ) {
        context.errors.push(`${path} must be an array of non-empty strings`);
    }
}

/**
 * The import root shared by older installations and the publisher's canonical sources.
 */
export const DEFAULT_IMPORT_PREFIX = '@ui';

/**
 * Accept a literal module name with optional scope and subpaths. The CLI supplies the slash
 * and wildcard itself, so relative paths, empty segments and patterns are invalid.
 */
export function isImportPrefix(value: unknown): value is string {
    return (
        typeof value === 'string' &&
        /^@?[A-Za-z0-9_][A-Za-z0-9_-]*(?:\/[A-Za-z0-9_][A-Za-z0-9_-]*)*$/u.test(value)
    );
}

/**
 * Validates iex-ui.config.json at runtime. Reject cssVariables set to false so the CLI cannot
 * write a theme that contradicts the user's settings.
 * @param value Parsed JSON.
 * @returns All configuration errors, including unsafe TypeScript path patterns.
 */
export function validateIexUiConfig(value: unknown): ValidationResult {
    const context: MutableValidation = { errors: [] };

    if (!isRecord(value)) {
        return {
            ok: false,
            errors: ['config must be an object'],
        };
    }

    rejectUnknownFields(
        context,
        value,
        [
            '$schema',
            'style',
            'importPrefix',
            'icons',
            'naturalDates',
            'framework',
            'typescript',
            'tailwind',
            'aliases',
            'registries',
        ],
        'config',
    );
    validateOptionalString(context, value, '$schema', 'config');

    requireString(context, value, 'style', 'config');

    if (Object.hasOwn(value, 'importPrefix') && !isImportPrefix(value['importPrefix'])) {
        context.errors.push(
            'config.importPrefix must be a module prefix such as @ui, @iexui or @team/ui without a trailing slash or wildcard.',
        );
    }

    const icons = value['icons'];
    if (
        Object.hasOwn(value, 'icons') &&
        icons !== 'lucide' &&
        icons !== 'fontawesome' &&
        icons !== 'both' &&
        icons !== 'none'
    ) {
        context.errors.push('config.icons must be lucide, fontawesome, both or none');
    }
    if (Object.hasOwn(value, 'naturalDates') && typeof value['naturalDates'] !== 'boolean') {
        context.errors.push('config.naturalDates must be a boolean');
    }

    if (value['framework'] !== 'angular') {
        context.errors.push('config.framework must be "angular"');
    }

    if (value['typescript'] !== true) {
        context.errors.push('config.typescript must be true');
    }

    const tailwind = value['tailwind'];

    if (!isRecord(tailwind)) {
        context.errors.push('config.tailwind must be an object');
    } else {
        rejectUnknownFields(context, tailwind, ['css', 'cssVariables'], 'config.tailwind');
        requireString(context, tailwind, 'css', 'config.tailwind');

        if (tailwind['cssVariables'] !== true) {
            context.errors.push(
                'config.tailwind.cssVariables must be true: iEX UI requires semantic CSS variables; static themes are not supported.',
            );
        }
    }

    const aliases = value['aliases'];

    if (!isRecord(aliases)) {
        context.errors.push('config.aliases must be an object');
    } else {
        rejectUnknownFields(
            context,
            aliases,
            ['ui', 'components', 'core', 'utils', 'styles'],
            'config.aliases',
        );

        for (const field of ['ui', 'components', 'core', 'utils', 'styles']) {
            requireString(context, aliases, field, 'config.aliases');
        }
    }

    const registries = value['registries'];

    if (!isRecord(registries)) {
        context.errors.push('config.registries must be an object');
    } else {
        for (const [name, pattern] of Object.entries(registries)) {
            if (!name.startsWith('@')) {
                context.errors.push(`config.registries key "${name}" must start with @`);
            }

            if (typeof pattern !== 'string' || !pattern.includes('{name}')) {
                context.errors.push(`config.registries.${name} must be a string with {name}`);
            }
        }
    }

    return {
        ok: context.errors.length === 0,
        errors: context.errors,
    };
}

/**
 * Validates the registry catalog at runtime.
 * @param value Parsed JSON.
 * @returns Validation result.
 */
export function validateIexUiRegistry(value: unknown): ValidationResult {
    const context: MutableValidation = { errors: [] };

    if (!isRecord(value)) {
        return {
            ok: false,
            errors: ['registry must be an object'],
        };
    }

    rejectUnknownFields(
        context,
        value,
        ['$schema', 'name', 'homepage', 'version', 'framework', 'items'],
        'registry',
    );
    validateOptionalString(context, value, '$schema', 'registry');

    requireString(context, value, 'name', 'registry');
    requireString(context, value, 'homepage', 'registry');
    requireString(context, value, 'version', 'registry');

    if (value['framework'] !== 'angular') {
        context.errors.push('registry.framework must be "angular"');
    }

    const items = value['items'];

    if (!Array.isArray(items)) {
        context.errors.push('registry.items must be an array');
    } else {
        items.forEach((item, index) => {
            validateRegistryItem(context, item, `registry.items[${index}]`);
        });
    }

    return {
        ok: context.errors.length === 0,
        errors: context.errors,
    };
}

/**
 * Checks one registry item.
 * @param context Collected validation errors.
 * @param value Item data.
 * @param path JSON path for diagnostics.
 */
function validateRegistryItem(context: MutableValidation, value: unknown, path: string): void {
    if (!isRecord(value)) {
        context.errors.push(`${path} must be an object`);
        return;
    }

    rejectUnknownFields(
        context,
        value,
        ['name', 'type', 'title', 'description', 'files', 'dependencies', 'registryDependencies', 'meta'],
        path,
    );

    requireString(context, value, 'name', path);
    requireString(context, value, 'title', path);
    requireString(context, value, 'description', path);

    const type = value['type'];
    const allowedTypes: readonly IexUiRegistryItemType[] = [
        'registry:ui',
        'registry:component',
        'registry:lib',
        'registry:style',
        'registry:file',
    ];

    if (!allowedTypes.includes(type as IexUiRegistryItemType)) {
        context.errors.push(`${path}.type has unsupported value`);
    }

    requireStringArray(context, value['dependencies'], `${path}.dependencies`);
    requireStringArray(context, value['registryDependencies'], `${path}.registryDependencies`);

    if (value['meta'] !== undefined && !isRecord(value['meta'])) {
        context.errors.push(`${path}.meta must be an object`);
    }

    const files = value['files'];

    if (!Array.isArray(files)) {
        context.errors.push(`${path}.files must be an array`);
    } else {
        files.forEach((file, index) => {
            validateRegistryFile(context, file, `${path}.files[${index}]`);
        });
    }
}

/**
 * Checks one file in a registry item.
 * @param context Collected validation errors.
 * @param value File data.
 * @param path JSON path for diagnostics.
 */
function validateRegistryFile(context: MutableValidation, value: unknown, path: string): void {
    if (!isRecord(value)) {
        context.errors.push(`${path} must be an object`);
        return;
    }

    rejectUnknownFields(context, value, ['path', 'type', 'target'], path);

    const sourcePath = getRequiredString(context, value, 'path', path);
    const targetPath = getRequiredString(context, value, 'target', path);

    validatePortableRelativePath(context, sourcePath, `${path}.path`);
    validatePortableRelativePath(context, targetPath, `${path}.target`, REGISTRY_TARGET_ROOTS);

    const type = value['type'];
    const allowedTypes: readonly IexUiRegistryFileType[] = [
        'registry:ui',
        'registry:component',
        'registry:lib',
        'registry:style',
        'registry:file',
    ];

    if (!allowedTypes.includes(type as IexUiRegistryFileType)) {
        context.errors.push(`${path}.type has unsupported value`);
    }
}

/**
 * Validates the configuration before exposing its typed fields.
 * @param value Parsed JSON.
 * @returns The original configuration with its validated type.
 * @throws If validation fails, with all errors in a single message.
 */
export function asIexUiConfig(value: unknown): IexUiConfig {
    const result = validateIexUiConfig(value);

    if (!result.ok) {
        throw new Error(result.errors.join('\n'));
    }

    return value as IexUiConfig;
}

/**
 * Validates the registry before exposing its typed fields.
 * @param value Parsed JSON.
 * @returns The original registry with its validated type.
 * @throws If validation fails, with all errors in a single message.
 */
export function asIexUiRegistry(value: unknown): IexUiRegistry {
    const result = validateIexUiRegistry(value);

    if (!result.ok) {
        throw new Error(result.errors.join('\n'));
    }

    return value as IexUiRegistry;
}

export { createCatalogSearch, type CatalogSearchEntry } from './search.js';
export * from './theme.js';

export * from './profile.js';
export * from './design-tokens.js';

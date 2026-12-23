import type { IexUiConfig, IexUiRegistryItem } from '@iexexchanger/iex-ui-schema';

/**
 * Optional selections shared by the graph resolver and the syntax-tree rewriter. An empty
 * selection reproduces the unmodified published catalog.
 */
export type InstallationOptions = Pick<IexUiConfig, 'icons' | 'naturalDates'>;
export const naturalDateTarget = 'components/date-picker/natural-date.ts';

/**
 * The host owns Font Awesome imports. When Lucide is disabled, built-in indicators keep all
 * controls visible, including controls for which the host has not supplied a replacement.
 */
export function usesControlSymbols(options: InstallationOptions): boolean {
    return options.icons === 'none' || options.icons === 'fontawesome';
}

/**
 * Resolves optional packages before dependency traversal. The catalog and its source hashes
 * always describe the original files. Only the consumer's installation plan is specialized.
 * @param item Published registry entry.
 * @param options Validated project switches.
 * @returns Original entry or a project-specific dependency and file list.
 */
export function installationItem(
    item: IexUiRegistryItem,
    options: InstallationOptions,
): IexUiRegistryItem {
    const symbols = usesControlSymbols(options) && item.dependencies.includes('@lucide/icons');
    const omitParser = item.name === 'date-picker' && options.naturalDates === false;
    if (!symbols && !omitParser) return item;

    return {
        ...item,
        dependencies: item.dependencies.filter((name) => {
            if (symbols && name === '@lucide/icons') return false;
            return !omitParser || name !== 'chrono-node';
        }),
        registryDependencies: symbols
            ? [...item.registryDependencies, 'control-symbols']
            : item.registryDependencies,
        files: omitParser
            ? item.files.filter((file) => file.target !== naturalDateTarget)
            : item.files,
    };
}

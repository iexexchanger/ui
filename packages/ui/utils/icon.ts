import { InjectionToken, inject, type Provider } from '@angular/core';

/**
 * Lucide geometry node. The package type allows children, but the renderer draws only supported
 * top-level shapes.
 */
type IconNode = readonly [
    tag: string,
    attributes: Readonly<Record<string, unknown>>,
    children?: readonly IconNode[],
];

/**
 * Icon data for a built-in indicator, a named Lucide shape or a Font Awesome definition.
 * Dimensions describe the SVG coordinate system. CSS determines the displayed size.
 */
export type UiIcon =
    | {
          readonly name?: string;
          /**
           * Marks a built-in indicator so controls can expose the active provider in the DOM.
           */
          readonly native?: boolean;
          readonly node: readonly IconNode[];
          readonly aliases?: readonly string[];
          readonly size?: number;
          readonly width?: number;
          readonly height?: number;
      }
    | {
          readonly prefix?: string;
          readonly iconName?: string;
          readonly icon: readonly [
              width: number,
              height: number,
              aliases: unknown,
              unicode: unknown,
              paths: string | readonly string[],
          ];
      };

/**
 * Overrides for the current subtree. Without a provider, icons use their original data without
 * allocating a map per instance.
 */
export const UI_ICON_OVERRIDES = new InjectionToken<ReadonlyMap<string, UiIcon>>(
    'UI_ICON_OVERRIDES',
);

/**
 * Maps Lucide exports and icon names to the same key.
 * @param name Override key, such as ChevronDown or chevron-down.
 * @returns A normalized lookup key independent of the icon package.
 */
function iconKey(name: string): string {
    return name
        .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
        .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
        .toLowerCase();
}

/**
 * Overrides named icons for an application or a component subtree. Nested providers inherit
 * all mappings except the keys they replace. Direct Font Awesome inputs pass through unchanged.
 * @param overrides Icons indexed by Lucide name. Single-layer and multilayer Font Awesome
 *   definitions work without global registration.
 * @returns Provider for the application or component's providers array.
 * @example providers: [provideUiIcons({ 'chevron-down': myChevron, check: myCheck })]
 */
export function provideUiIcons(overrides: Readonly<Record<string, UiIcon>>): Provider {
    return {
        provide: UI_ICON_OVERRIDES,
        /**
         * Build the map once per injector. Use skipSelf to read the parent map without resolving
         * this provider recursively.
         */
        useFactory: (): ReadonlyMap<string, UiIcon> => {
            const parent = inject(UI_ICON_OVERRIDES, { optional: true, skipSelf: true });
            const icons = new Map(parent);
            for (const [name, icon] of Object.entries(overrides)) {
                icons.set(iconKey(name), icon);
            }
            return icons;
        },
    };
}

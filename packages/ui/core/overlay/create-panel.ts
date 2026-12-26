import { inject, isDevMode } from '@angular/core';
import { UI_ADAPTIVE_CONTROLS } from './adaptive';
import type { UiPanelOptions, UiPanelRenderer, UiPanelTarget } from './adaptive';
import { UiAnchoredOverlay } from './anchored-overlay';

/**
 * Keeps standalone installations functional without Drawer. Warn once for a forced modal
 * that cannot be fulfilled by the installed providers.
 */
export function createUiPanel(target: UiPanelTarget): UiPanelRenderer {
    const profile = inject(UI_ADAPTIVE_CONTROLS, { optional: true });
    const layer = new UiAnchoredOverlay();
    if (profile) return profile.create(target, layer);
    if (!isDevMode()) return layer;
    let warned = false;
    return {
        direction: layer.direction,
        placedSide: layer.placedSide,
        owns: (event) => layer.owns(event),
        getPanel: () => layer.getPanel(),
        /**
         * Retains connected positioning when the optional modal renderer is absent.
         */
        synchronize(options: UiPanelOptions): void {
            if (
                !warned &&
                options.open &&
                (options.presentation === 'drawer' || options.presentation === 'fullscreen')
            ) {
                warned = true;
                console.warn(
                    'Install @iex-ui/drawer and register provideUiAdaptiveControls() to enable modal presentations.',
                );
            }
            layer.synchronize(options);
        },
    };
}

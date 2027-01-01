import { webViewHost } from '@ui/integrations/mobile-host';
import { provideUi, provideUiAdaptiveControls } from '@ui/components/drawer';
import type { Routes } from '@angular/router';

/**
 * Acts as a minimal WebView host. Only a consumed action prevents the host's navigation.
 * Test code dispatches a cancelable event without adding browser history entries.
 */
function listenBack(consume: () => boolean): () => void {
    /**
     * Stops after the topmost layer accepts the request.
     */
    const handle = (event: Event): void => {
        if (!event.defaultPrevented && consume()) event.preventDefault();
    };
    document.addEventListener('host-back', handle);
    return () => document.removeEventListener('host-back', handle);
}

export const routes: Routes = [
    {
        path: 'mobile-workspace',
        providers: [
            provideUi({
                host: () =>
                    webViewHost({
                        connect: (publish) => {
                            publish({ theme: 'dark', insets: { bottom: 24 } });
                            return () => undefined;
                        },
                    }),
            }),
        ],
        loadComponent: () =>
            import('./mobile-workspace.component').then((m) => m.MobileWorkspaceComponent),
    },
    {
        path: 'adaptive-controls',
        providers: [provideUiAdaptiveControls({ widthSource: 'container', listenBack })],
        loadComponent: () =>
            import('./adaptive-controls.component').then((m) => m.AdaptiveControlsComponent),
    },
    {
        path: 'sidebar-navigation',
        loadComponent: () =>
            import('./sidebar-navigation-fixture.component').then(
                (module) => module.SidebarNavigationFixtureComponent,
            ),
    },
    {
        path: 'interaction-adapters',
        loadComponent: () =>
            import('./interaction-adapters.component').then((m) => m.InteractionAdaptersComponent),
    },
    {
        path: 'sdk-text',
        loadComponent: () =>
            import('./sdk-text-fixture.component').then((m) => m.SdkTextFixtureComponent),
    },
    {
        path: 'sdk-forms',
        loadChildren: () =>
            import('./sdk-forms-fixture.component').then((m) => m.SDK_FORMS_FIXTURE_ROUTES),
    },
    {
        path: 'select-keyboard-audit',
        loadComponent: () =>
            import('./select-keyboard-audit.component').then((m) => m.SelectKeyboardAuditComponent),
    },
    {
        path: 'select-shadow-forms',
        loadComponent: () =>
            import('./select-shadow-forms.component').then((m) => m.SelectShadowFormsComponent),
    },
    {
        path: 'early-navigation',
        loadComponent: () =>
            import('./early-navigation.component').then((module) => module.EarlyNavigationComponent),
    },
    {
        path: 'early-input',
        loadComponent: () =>
            import('./early-input.component').then((module) => module.EarlyInputComponent),
    },
    {
        path: 'number-field',
        loadComponent: () =>
            import('./number-field-fixture.component').then((m) => m.NumberFieldFixtureComponent),
    },
    {
        path: 'table',
        loadComponent: () =>
            import('./table-fixture.component').then((m) => m.TableFixtureComponent),
    },
    {
        path: 'chart-carousel',
        loadComponent: () =>
            import('./chart-carousel-fixture.component').then(
                (m) => m.ChartCarouselFixtureComponent,
            ),
    },
    {
        path: 'forms-fixes',
        loadComponent: () => import('./forms-fixes.component').then((m) => m.FormsFixesComponent),
    },
    {
        path: 'overlay-boundaries',
        loadComponent: () =>
            import('./overlay-boundaries.component').then((m) => m.OverlayBoundariesComponent),
    },
    {
        path: 'code-block-streaming',
        loadComponent: () =>
            import('./code-block-streaming-fixture.component').then(
                (m) => m.CodeBlockStreamingFixtureComponent,
            ),
    },
    {
        path: 'virtual-lists',
        loadComponent: () =>
            import('./virtual-lists-fixture.component').then((m) => m.VirtualListsFixtureComponent),
    },
    {
        path: 'adaptive-virtual',
        providers: [provideUiAdaptiveControls()],
        loadComponent: () =>
            import('./select-virtual-fixture.component').then(
                (m) => m.SelectVirtualFixtureComponent,
            ),
    },
    {
        path: 'select-virtual',
        loadComponent: () =>
            import('./select-virtual-fixture.component').then(
                (m) => m.SelectVirtualFixtureComponent,
            ),
    },
    {
        path: 'attachment-trace',
        loadComponent: () =>
            import('./attachment-trace-fixture.component').then(
                (m) => m.AttachmentTraceFixtureComponent,
            ),
    },
    {
        path: 'overlay-review',
        loadComponent: () =>
            import('./overlay-review.component').then((m) => m.OverlayReviewComponent),
    },
    {
        path: 'sonner',
        loadComponent: () =>
            import('./sonner-fixture.component').then((m) => m.SonnerFixtureComponent),
    },
    {
        path: 'performance/message-scroller-rich-text',
        loadComponent: () =>
            import('./message-scroller-rich-text.component').then(
                (m) => m.MessageScrollerRichTextComponent,
            ),
    },
    {
        path: 'forms-options',
        loadComponent: () =>
            import('./forms-options.component').then((m) => m.FormsOptionsComponent),
    },
    {
        path: 'code-block',
        loadComponent: () =>
            import('./code-block-fixture.component').then((m) => m.CodeBlockFixtureComponent),
    },
    {
        path: 'drawer-context',
        loadComponent: () =>
            import('./drawer-context.component').then((m) => m.DrawerContextComponent),
    },
    {
        path: 'dialog-context',
        loadComponent: () =>
            import('./dialog-context.component').then((m) => m.DialogContextComponent),
    },
    {
        path: 'native-reset',
        loadComponent: () => import('./native-reset.component').then((m) => m.NativeResetComponent),
    },
    {
        path: 'theme-transitions',
        loadComponent: () =>
            import('./theme-transitions.component').then((m) => m.ThemeTransitionsComponent),
    },
    {
        path: 'regressions',
        loadComponent: () => import('./regressions.component').then((m) => m.RegressionsComponent),
    },
    {
        path: 'ssr',
        loadComponent: () => import('./ssr-fixture.component').then((m) => m.SsrFixtureComponent),
    },
    {
        path: 'contracts',
        providers: [provideUiAdaptiveControls({ listenBack })],
        loadComponent: () => import('./contracts.component').then((m) => m.ContractsComponent),
    },
    {
        path: 'performance',
        loadComponent: () => import('./performance.component').then((m) => m.PerformanceComponent),
    },
    {
        path: 'toast-layout',
        loadComponent: () => import('./toast-layout.component').then((m) => m.ToastLayoutComponent),
    },
    {
        path: 'alert-layout',
        loadComponent: () => import('./alert-layout.component').then((m) => m.AlertLayoutComponent),
    },
    { path: '', pathMatch: 'full', redirectTo: 'contracts' },
];

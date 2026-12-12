import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterNextRender,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import { UiPortalContext } from '@ui/core/overlay/portal-context';
import { ActivatedRoute } from '@angular/router';
import { CookieService } from 'ngx-cookie-service';
import {
    DEFAULT_UI_THEME_CONFIG,
    ThemeService,
    UI_THEME_CONFIG,
    type UiThemeConfig,
} from '@ui/core/theme';

/**
 * Selects a transition suppression mode for an isolated browser test. The query parameter changes
 * only the fixture provider, preserving the public theme API.
 *
 * @returns A configuration that starts in light mode without a cookie.
 */
function createThemeTransitionConfig(): UiThemeConfig {
    const route = inject(ActivatedRoute);

    return {
        ...DEFAULT_UI_THEME_CONFIG,
        defaultMode: 'light',
        enableSystem: false,
        disableTransitionOnChange: route.snapshot.queryParamMap.get('disable') !== 'false',
    };
}

/**
 * Checks that CSS transitions resume after a theme change. The first portal copies local variables
 * from main. The second inherits the first portal’s context. Moving nodes after the browser
 * renders preserves SSR markup and CSS scope. The route owns a separate ThemeService and disables
 * cookies for a predictable initial color.
 */
@Component({
    selector: 'verification-theme-transitions',
    providers: [
        ThemeService,
        { provide: UI_THEME_CONFIG, useFactory: createThemeTransitionConfig },
        { provide: CookieService, useValue: null },
    ],
    template: `
        <main #source [attr.data-theme-portals-ready]="portalsReady()">
            <h1>Переходы при смене темы</h1>
            <button type="button" (click)="setLightTheme()">Светлая тема</button>
            <button type="button" (click)="setDarkTheme()">Тёмная тема</button>
            <button type="button" (click)="enableAccent()">Обычный переход</button>
            <output data-theme-state>{{ theme.resolvedTheme() }}</output>
            <div
                data-theme-transition-probe="inline"
                class="theme-transition-probe"
                [class.theme-transition-probe--accent]="accent()"
            ></div>
            <div #portal data-theme-transition-probe="portal" class="theme-transition-probe">
                <span #nestedSource></span>
            </div>
            <div
                #nestedPortal
                data-theme-transition-probe="nested-portal"
                class="theme-transition-probe"
            ></div>
        </main>
    `,
    styles: `
        :host {
            --theme-transition-probe-color: rgb(240, 244, 248);
        }

        :host-context(.dark) {
            --theme-transition-probe-color: rgb(12, 24, 36);
        }

        .theme-transition-probe {
            width: 100px;
            height: 100px;
            background-color: var(--theme-transition-probe-color);
            transition: background-color 10s linear;
        }

        .theme-transition-probe::before {
            display: block;
            width: 25px;
            height: 25px;
            content: '';
            background-color: var(--theme-transition-probe-color);
            transition: background-color 10s linear;
        }

        .theme-transition-probe--accent {
            background-color: rgb(64, 128, 192);
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeTransitionsComponent {
    protected readonly theme = inject(ThemeService);
    protected readonly accent = signal(false);
    protected readonly portalsReady = signal(false);
    private readonly source = viewChild.required<ElementRef<HTMLElement>>('source');
    private readonly portal = viewChild.required<ElementRef<HTMLElement>>('portal');
    private readonly nestedSource = viewChild.required<ElementRef<HTMLElement>>('nestedSource');
    private readonly nestedPortal = viewChild.required<ElementRef<HTMLElement>>('nestedPortal');
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Initializes the theme and links the two portal contexts. Leaving the route releases all
     * moved nodes and observers.
     */
    public constructor() {
        this.theme.initialize();
        afterNextRender(() => {
            const source = this.source().nativeElement;
            const portal = this.portal().nativeElement;
            const nestedSource = this.nestedSource().nativeElement;
            const nestedPortal = this.nestedPortal().nativeElement;
            const outerContext = new UiPortalContext();
            const innerContext = new UiPortalContext();
            // Capture context before moving the nodes. Initial setup must not animate from an
            // unset local variable to a color.
            outerContext.connect(source, portal);
            source.ownerDocument.body.appendChild(portal);
            innerContext.connect(nestedSource, nestedPortal);
            source.ownerDocument.body.appendChild(nestedPortal);
            this.destroyRef.onDestroy(() => {
                innerContext.disconnect();
                outerContext.disconnect();
                nestedPortal.remove();
                portal.remove();
            });
            this.portalsReady.set(true);
        });
    }

    /**
     * Switches to light mode through the public theme service.
     */
    protected setLightTheme(): void {
        this.theme.setLightMode();
    }

    /**
     * Switches to dark mode through the public theme service.
     */
    protected setDarkTheme(): void {
        this.theme.setDarkMode();
    }

    /**
     * Starts a normal color change once the theme switch is complete.
     */
    protected enableAccent(): void {
        this.accent.set(true);
    }
}

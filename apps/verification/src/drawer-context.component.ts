import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDrawerComponent,
    UiDrawerContentComponent,
    UiDrawerTitleComponent,
    UiDrawerTriggerDirective,
} from '@ui/components/drawer';

/**
 * Checks inherited Drawer styles in a browser.
 *
 * The local section supplies the theme, direction, density, and tokens before the content moves
 * into a portal. The nested panel has its own intrinsic height to expose accidental inheritance of
 * the parent controller’s geometry.
 */
@Component({
    selector: 'verification-drawer-context',
    imports: [
        UiButtonComponent,
        UiDrawerComponent,
        UiDrawerContentComponent,
        UiDrawerTitleComponent,
        UiDrawerTriggerDirective,
    ],
    template: `
        <main>
            <h1>Локальное оформление Drawer</h1>
            <section id="drawer-context-scope"
                [class.light]="light()" [class.dark]="!light()"
                [attr.dir]="direction()" [attr.lang]="language()"
                [attr.data-ui-density]="compact() ? 'compact' : 'comfortable'"
                [style.--popover]="popoverColor()"
                style="font-family: monospace; --drawer-context-brand: rgb(120, 40, 180)">
                <ui-drawer [(open)]="opened">
                    <button uiButton uiDrawerTrigger id="drawer-context-open">Открыть локальную панель</button>
                    <ui-drawer-content class="verification-context-drawer" panelHeight="430px"
                        keepMounted [showCloseButton]="true">
                        <div class="flex min-h-0 flex-1 flex-col gap-3 p-5">
                            <ui-drawer-title>Локальная панель</ui-drawer-title>
                            <button uiButton id="drawer-context-theme" (click)="toggleTheme()">Сменить тему</button>
                            <button uiButton id="drawer-context-direction" (click)="toggleDirection()">Сменить направление</button>
                            <button uiButton id="drawer-context-density" (click)="toggleDensity()">Сменить плотность</button>
                            <ui-drawer [(open)]="nestedOpened">
                                <button uiButton uiDrawerTrigger id="drawer-context-nested-open">Открыть вложенную панель</button>
                                <ui-drawer-content class="verification-context-child" [showCloseButton]="true">
                                    <div class="flex flex-col gap-3 p-5">
                                        <ui-drawer-title>Вложенная панель</ui-drawer-title>
                                        <p>Собственная высота по содержимому.</p>
                                        <button uiButton id="drawer-context-child-action">Вложенное действие</button>
                                    </div>
                                </ui-drawer-content>
                            </ui-drawer>
                        </div>
                    </ui-drawer-content>
                </ui-drawer>
            </section>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrawerContextComponent {
    protected readonly opened = signal<boolean | null>(false);
    protected readonly nestedOpened = signal<boolean | null>(false);
    protected readonly light = signal(true);
    protected readonly compact = signal(false);
    protected readonly direction = signal<'rtl' | 'ltr'>('rtl');
    protected readonly language = computed<string>(() => this.direction() === 'rtl' ? 'ar' : 'ru');
    protected readonly popoverColor = computed<string>(() =>
        this.light() ? 'rgb(240, 244, 250)' : 'rgb(24, 36, 58)',
    );

    /**
     * Changes the local theme and panel color without replacing the open portal.
     */
    protected toggleTheme(): void {
        this.light.update((light) => !light);
    }

    /**
     * Updates the local section’s direction and language to check live context propagation.
     */
    protected toggleDirection(): void {
        this.direction.update((direction) => direction === 'rtl' ? 'ltr' : 'rtl');
    }

    /**
     * Changes only the density attribute to verify that updates work without class or style
     * changes.
     */
    protected toggleDensity(): void {
        this.compact.update((compact) => !compact);
    }
}

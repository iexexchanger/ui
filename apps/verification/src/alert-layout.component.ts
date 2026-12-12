import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiAlertActionComponent,
    UiAlertComponent,
    UiAlertDescriptionComponent,
    UiAlertTitleComponent,
} from '@ui/components/alert';
import { UiButtonComponent } from '@ui/components/button';
import type { UiAlertVariant } from '@ui/components/alert';

/**
 * Describes an Alert with one or two text sections. A plain SVG exercises icon placement in the
 * CSS grid.
 */
interface AlertLayoutCase {
    readonly id: string;
    readonly title: boolean;
    readonly description: boolean;
    readonly icon: boolean;
    readonly variant: UiAlertVariant;
}

/**
 * Checks Alert layout independently of the showcase. The wide action still fits on its own row at
 * 320 px, so the test can detect when an adjacent auto-sized column squeezes the text.
 */
@Component({
    selector: 'verification-alert-layout',
    imports: [
        UiAlertComponent,
        UiAlertTitleComponent,
        UiAlertDescriptionComponent,
        UiAlertActionComponent,
        UiButtonComponent,
    ],
    template: `
        <main>
            <h1>Геометрия встроенных уведомлений</h1>
            <div class="grid gap-6 py-4">
                @for (example of cases; track example.id) {
                    <ui-alert [attr.data-case]="example.id" [variant]="example.variant">
                        @if (example.icon) {
                            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 4v12" /></svg>
                        }
                        @if (example.title) {
                            <ui-alert-title>Изменения сохранены</ui-alert-title>
                        }
                        @if (example.description) {
                            <ui-alert-description>
                                Настройки рабочего пространства обновлены.
                            </ui-alert-description>
                        }
                        <ui-alert-action>
                            <button uiButton type="button" variant="outline">
                                Подробнее об изменениях
                            </button>
                        </ui-alert-action>
                    </ui-alert>
                }
            </div>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertLayoutComponent {
    protected readonly cases: readonly AlertLayoutCase[] = (
        ['default', 'destructive'] as const
    ).flatMap((variant) =>
        [false, true].flatMap((icon) => [
            { id: `${variant}-${icon}-title`, title: true, description: false, icon, variant },
            {
                id: `${variant}-${icon}-description`,
                title: false,
                description: true,
                icon,
                variant,
            },
            { id: `${variant}-${icon}-both`, title: true, description: true, icon, variant },
        ]),
    );
}

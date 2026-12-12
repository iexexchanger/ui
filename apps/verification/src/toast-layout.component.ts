import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { UiToasterComponent, UiToastService } from '@ui/components/toast';
import type { UiToastPosition } from '@ui/components/toast';

/**
 * Measures Toast layout on an isolated browser page. Native buttons and the public service drive
 * production card markup, animations, theme inheritance, and safe-area calculations.
 */
@Component({
    selector: 'verification-toast-layout',
    imports: [UiToasterComponent],
    template: `
        <h1>Геометрия уведомлений</h1>
        <!-- The buttons sit between the upper and lower Toast rows so a normal click reaches them
             without bypassing hit testing. -->
        <div class="flex flex-wrap gap-3 p-4" style="margin-top: 350px">
            <button type="button" (click)="showRow('top')">Показать верхнюю строку</button>
            <button type="button" (click)="showRow('bottom')">Показать нижнюю строку</button>
            <button type="button" (click)="showCorner()">Показать верхний левый угол</button>
            <button type="button" (click)="clear()">Очистить уведомления</button>
        </div>
        <output role="status" aria-label="Исходные позиции">{{ positions() }}</output>
        <section
            class="dark"
            dir="rtl"
            lang="ar"
            style="transform: scale(.8); contain: paint; --popover: #112233; --popover-foreground: #ffffff"
        >
            <ui-toaster [expand]="true" [closeButton]="true" [offset]="32" />
        </section>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastLayoutComponent {
    private readonly service = inject(UiToastService);
    protected readonly positions = computed(() =>
        this.service
            .toasts()
            .map((toast) => toast.position)
            .sort()
            .join(', '),
    );

    protected showRow(edge: 'top' | 'bottom'): void {
        for (const horizontal of ['left', 'center', 'right'] as const) {
            const position: UiToastPosition = `${edge}-${horizontal}`;
            this.service.show(`Позиция ${position}`, {
                position,
                duration: Number.POSITIVE_INFINITY,
            });
        }
    }

    protected showCorner(): void {
        this.service.show('Отдельный угол', {
            position: 'top-left',
            duration: Number.POSITIVE_INFINITY,
        });
    }

    protected clear(): void {
        this.service.clearAll();
    }
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiMasterDetailComponent } from '@ui/components/master-detail';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Keep the same selection and editor when a two-pane view narrows.
 */
@Component({
    selector: 'iex-master-detail-detailed-examples',
    imports: [ExampleCardComponent, UiMasterDetailComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Master Detail"
            packageName="@ui/components/master-detail"
            description="Keep the same selection and editor when a two-pane view narrows."
        >
            <div class="grid w-full min-w-0 grid-cols-1 gap-3">
                <ui-master-detail [(detailOpen)]="open">
                    <div uiMasterList class="grid gap-1">
                        @for (item of items; track item) {
                            <button
                                type="button"
                                class="min-h-11 rounded-md border px-3 text-start"
                                (click)="active.set(item); open.set(true)"
                            >
                                {{ item }}
                            </button>
                        }
                    </div>
                    <article class="rounded-md border p-3">
                        <h3 class="font-medium">{{ active() }}</h3>
                        <p class="text-muted-foreground">Delivery preferences</p>
                    </article>
                </ui-master-detail>
            </div>
        </iex-example-card>
    `,
})
export class MasterDetailDetailedExamplesComponent {
    protected readonly items = ['North', 'South'];
    protected readonly active = signal('North');
    protected readonly open = signal(false);
}

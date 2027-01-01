import { NgTemplateOutlet } from '@angular/common';
import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormField, email, form, required } from '@angular/forms/signals';
import { map } from 'rxjs';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDialogComponent,
    UiDialogTriggerDirective,
    UiDialogContentComponent,
    UiDialogHeaderComponent,
    UiDialogTitleComponent,
    UiDialogDescriptionComponent,
} from '@ui/components/dialog';
import {
    UiDrawerComponent,
    UiDrawerTriggerDirective,
    UiDrawerCloseDirective,
    UiDrawerContentComponent,
    UiDrawerHeaderComponent,
    UiDrawerTitleComponent,
    UiDrawerDescriptionComponent,
    UiDrawerFooterComponent,
} from '@ui/components/drawer';
import type {
    UiDrawerSnapPoint,
    UiDrawerSwipeDirection,
    UiDrawerVariant,
} from '@ui/components/drawer';
import { UiInputDirective } from '@ui/components/input';
import { UiToastService } from '@ui/components/toast';

/**
 * Delivery slot in the main example. Its ID connects the form state to the selected label.
 */
interface DeliveryTime {
    readonly id: string;
    readonly label: string;
    readonly description: string;
    readonly badge?: string;
}

/**
 * Interactive examples of the responsive Drawer and its public settings.
 *
 * Standard and nested drawers open from the right on desktop and the bottom on mobile. The
 * handle is opt-in. Other examples cover snap points, nonmodal behavior, and switching from
 * Drawer to Dialog at 768 px. The page retains form data across closing and portal changes.
 * The English time ranges read from left to right even when the surrounding panel uses RTL.
 */
@Component({
    selector: 'app-drawer-examples',
    imports: [
        NgTemplateOutlet,
        FormField,
        UiButtonComponent,
        UiInputDirective,
        UiDialogComponent,
        UiDialogTriggerDirective,
        UiDialogContentComponent,
        UiDialogHeaderComponent,
        UiDialogTitleComponent,
        UiDialogDescriptionComponent,
        UiDrawerComponent,
        UiDrawerTriggerDirective,
        UiDrawerCloseDirective,
        UiDrawerContentComponent,
        UiDrawerHeaderComponent,
        UiDrawerTitleComponent,
        UiDrawerDescriptionComponent,
        UiDrawerFooterComponent,
    ],
    template: `
        <section id="drawer-examples" class="grid min-w-0 gap-6">
            <div class="space-y-3">
                <h3 class="font-medium">Panel styling</h3>
                <div class="flex flex-wrap gap-2" role="group" aria-label="Drawer variant">
                    <button
                        uiButton
                        [variant]="drawerVariant() === 'inset' ? 'default' : 'outline'"
                        [attr.aria-pressed]="drawerVariant() === 'inset'"
                        (click)="drawerVariant.set('inset')"
                    >
                        With spacing
                    </button>
                    <button
                        uiButton
                        [variant]="drawerVariant() === 'default' ? 'default' : 'outline'"
                        [attr.aria-pressed]="drawerVariant() === 'default'"
                        (click)="drawerVariant.set('default')"
                    >
                        Standard
                    </button>
                </div>
                <p class="text-sm text-muted-foreground">
                    The variant applies to every example, including nested panels.
                </p>
            </div>
            <div class="space-y-3">
                <h3 class="font-medium">Responsive panel</h3>
                <p class="text-sm text-muted-foreground">
                    Right on desktop, bottom with a handle on mobile.
                </p>
                <ui-drawer
                    [variant]="drawerVariant()"
                    [(open)]="deliveryOpen"
                    [swipeDirection]="responsiveDirection()"
                    [showSwipeHandle]="isMobile()"
                >
                    <button uiButton uiDrawerTrigger variant="secondary">
                        Choose a delivery time
                    </button>
                    <ui-drawer-content>
                        <ui-drawer-header>
                            <ui-drawer-title>Choose a delivery time</ui-drawer-title>
                            <ui-drawer-description>
                                Your order will be ready at the selected time.
                            </ui-drawer-description>
                        </ui-drawer-header>
                        <div
                            class="ui-drawer-scroll-fade min-h-0 flex-1 overflow-y-auto overscroll-contain p-4"
                        >
                            <fieldset class="grid gap-2">
                                <legend class="sr-only">Delivery time</legend>
                                @for (time of deliveryTimes; track time.id) {
                                    <label
                                        class="flex cursor-pointer items-center gap-4 rounded-xl border p-4 has-checked:border-primary has-checked:bg-primary/5"
                                    >
                                        <span class="grid min-w-0 flex-1 gap-1">
                                            <span
                                                class="flex flex-wrap items-center gap-2 font-medium"
                                            >
                                                <bdi dir="ltr">{{ time.label }}</bdi>
                                                @if (time.badge) {
                                                    <span
                                                        class="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium"
                                                    >
                                                        {{ time.badge }}
                                                    </span>
                                                }
                                            </span>
                                            <span class="text-sm text-muted-foreground">
                                                <bdi dir="ltr">{{ time.description }}</bdi>
                                            </span>
                                        </span>
                                        <input
                                            type="radio"
                                            class="size-4 shrink-0 accent-primary"
                                            [formField]="deliveryForm.time"
                                            [value]="time.id"
                                        />
                                    </label>
                                }
                            </fieldset>
                        </div>
                        <ui-drawer-footer>
                            <button uiButton class="h-[34px]" (click)="confirmDelivery()">
                                Confirm time
                            </button>
                            <button uiButton uiDrawerClose variant="outline">Cancel</button>
                        </ui-drawer-footer>
                    </ui-drawer-content>
                </ui-drawer>
            </div>
            <div class="space-y-3">
                <h3 class="font-medium">Opening sides</h3>
                <p class="text-sm text-muted-foreground">
                    The handle is hidden by default. Text inside remains selectable.
                </p>
                <div class="flex flex-wrap gap-2">
                    @for (item of directions; track item.value) {
                        <ui-drawer
                            [variant]="drawerVariant()"
                            [swipeDirection]="item.value"
                            [showSwipeHandle]="sideSettings().showHandle"
                        >
                            <button uiButton uiDrawerTrigger variant="outline">
                                {{ item.label }}
                            </button>
                            <ui-drawer-content>
                                <ui-drawer-header>
                                    <ui-drawer-title>Panel {{ item.description }}</ui-drawer-title>
                                    <ui-drawer-description>
                                        Space for your own content.
                                    </ui-drawer-description>
                                </ui-drawer-header>
                                <div class="min-h-0 flex-1 overflow-y-auto p-4">
                                    <div
                                        class="bg-muted group-data-[swipe-axis=x]/drawer-popup:size-full group-data-[swipe-axis=y]/drawer-popup:aspect-video group-data-[swipe-axis=y]/drawer-popup:w-full"
                                    ></div>
                                </div>
                                <ui-drawer-footer>
                                    <button uiButton uiDrawerClose variant="outline">
                                        Close panel
                                    </button>
                                </ui-drawer-footer>
                            </ui-drawer-content>
                        </ui-drawer>
                    }
                </div>
                <label class="flex items-center gap-2 text-sm pointer-coarse:min-h-11">
                    <input
                        type="checkbox"
                        class="size-4 accent-primary"
                        [formField]="sideSettingsForm.showHandle"
                    />
                    Show handles on side panels
                </label>
            </div>
            <div class="space-y-3">
                <h3 class="font-medium">Drag handle</h3>
                <ui-drawer [variant]="drawerVariant()" showSwipeHandle>
                    <button uiButton uiDrawerTrigger variant="outline">Panel with handle</button>
                    <ui-drawer-content>
                        <ui-drawer-header>
                            <ui-drawer-title>Panel dragging</ui-drawer-title>
                            <ui-drawer-description>
                                Drag the handle down to close the panel.
                            </ui-drawer-description>
                        </ui-drawer-header>
                        <div class="min-h-0 flex-1 overflow-y-auto p-4">
                            <div class="h-80 w-full rounded-2xl bg-muted"></div>
                        </div>
                        <ui-drawer-footer>
                            <button uiButton uiDrawerClose variant="outline">
                                Close panel with handle
                            </button>
                        </ui-drawer-footer>
                    </ui-drawer-content>
                </ui-drawer>
            </div>
            <div class="space-y-3">
                <h3 class="font-medium">Nested panels</h3>
                <p class="text-sm text-muted-foreground">
                    Four levels with a shared backdrop and sequential focus restoration.
                </p>
                <ui-drawer
                    [variant]="drawerVariant()"
                    [swipeDirection]="responsiveDirection()"
                    [showSwipeHandle]="isMobile()"
                >
                    <button uiButton uiDrawerTrigger variant="secondary">Open parent panel</button>
                    <ui-drawer-content>
                        <ui-drawer-header>
                            <ui-drawer-title>First level</ui-drawer-title>
                            <ui-drawer-description>
                                Open the next panel on the same side.
                            </ui-drawer-description>
                        </ui-drawer-header>
                        <div class="min-h-0 flex-1 overflow-y-auto p-4">
                            <div
                                class="bg-muted group-data-[swipe-axis=x]/drawer-popup:size-full group-data-[swipe-axis=y]/drawer-popup:aspect-video group-data-[swipe-axis=y]/drawer-popup:w-full"
                            ></div>
                        </div>
                        <ui-drawer-footer>
                            <ui-drawer
                                [variant]="drawerVariant()"
                                [swipeDirection]="responsiveDirection()"
                                [showSwipeHandle]="isMobile()"
                            >
                                <button uiButton uiDrawerTrigger variant="outline">
                                    Open second level
                                </button>
                                <ui-drawer-content>
                                    <ui-drawer-header>
                                        <ui-drawer-title>Second level</ui-drawer-title>
                                        <ui-drawer-description>
                                            The parent panel remains open behind this one.
                                        </ui-drawer-description>
                                    </ui-drawer-header>
                                    <div class="min-h-0 flex-1 overflow-y-auto p-4">
                                        <div
                                            class="bg-muted group-data-[swipe-axis=x]/drawer-popup:size-full group-data-[swipe-axis=y]/drawer-popup:aspect-video group-data-[swipe-axis=y]/drawer-popup:w-full"
                                        ></div>
                                    </div>
                                    <ui-drawer-footer>
                                        <ui-drawer
                                            [variant]="drawerVariant()"
                                            [swipeDirection]="responsiveDirection()"
                                            [showSwipeHandle]="isMobile()"
                                        >
                                            <button uiButton uiDrawerTrigger variant="outline">
                                                Open third level
                                            </button>
                                            <ui-drawer-content>
                                                <ui-drawer-header>
                                                    <ui-drawer-title>Third level</ui-drawer-title>
                                                    <ui-drawer-description>
                                                        Two open panels remain behind this one.
                                                    </ui-drawer-description>
                                                </ui-drawer-header>
                                                <div class="min-h-0 flex-1 overflow-y-auto p-4">
                                                    <div
                                                        class="bg-muted group-data-[swipe-axis=x]/drawer-popup:size-full group-data-[swipe-axis=y]/drawer-popup:aspect-video group-data-[swipe-axis=y]/drawer-popup:w-full"
                                                    ></div>
                                                </div>
                                                <ui-drawer-footer>
                                                    <ui-drawer
                                                        [variant]="drawerVariant()"
                                                        [swipeDirection]="responsiveDirection()"
                                                        [showSwipeHandle]="isMobile()"
                                                    >
                                                        <button
                                                            uiButton
                                                            uiDrawerTrigger
                                                            variant="outline"
                                                        >
                                                            Open fourth level
                                                        </button>
                                                        <ui-drawer-content>
                                                            <ui-drawer-header>
                                                                <ui-drawer-title>
                                                                    Fourth level
                                                                </ui-drawer-title>
                                                                <ui-drawer-description>
                                                                    The front panel controls
                                                                    gestures and focus.
                                                                </ui-drawer-description>
                                                            </ui-drawer-header>
                                                            <div
                                                                class="min-h-0 flex-1 overflow-y-auto p-4"
                                                            >
                                                                <div
                                                                    class="bg-muted group-data-[swipe-axis=x]/drawer-popup:size-full group-data-[swipe-axis=y]/drawer-popup:aspect-video group-data-[swipe-axis=y]/drawer-popup:w-full"
                                                                ></div>
                                                            </div>
                                                            <ui-drawer-footer>
                                                                <button
                                                                    uiButton
                                                                    uiDrawerClose
                                                                    variant="outline"
                                                                >
                                                                    Close fourth level
                                                                </button>
                                                            </ui-drawer-footer>
                                                        </ui-drawer-content>
                                                    </ui-drawer>
                                                    <button
                                                        uiButton
                                                        uiDrawerClose
                                                        variant="outline"
                                                    >
                                                        Close third level
                                                    </button>
                                                </ui-drawer-footer>
                                            </ui-drawer-content>
                                        </ui-drawer>
                                        <button uiButton uiDrawerClose variant="outline">
                                            Close second level
                                        </button>
                                    </ui-drawer-footer>
                                </ui-drawer-content>
                            </ui-drawer>
                            <button uiButton uiDrawerClose variant="outline">
                                Close first level
                            </button>
                        </ui-drawer-footer>
                    </ui-drawer-content>
                </ui-drawer>
            </div>
            <div class="space-y-3">
                <h3 class="font-medium">Non-modal panel</h3>
                <p class="text-sm text-muted-foreground">
                    The page remains available. Clicking outside keeps the panel open.
                </p>
                <ui-drawer
                    [variant]="drawerVariant()"
                    swipeDirection="right"
                    [modal]="false"
                    disablePointerDismissal
                >
                    <button uiButton uiDrawerTrigger variant="outline">Open non-modal panel</button>
                    <ui-drawer-content>
                        <ui-drawer-header>
                            <ui-drawer-title>Non-modal panel</ui-drawer-title>
                            <ui-drawer-description>
                                You can continue using the page.
                            </ui-drawer-description>
                        </ui-drawer-header>
                        <div class="min-h-0 flex-1 overflow-y-auto p-4">
                            <div class="size-full bg-muted"></div>
                        </div>
                        <ui-drawer-footer>
                            <button uiButton uiDrawerClose variant="outline">
                                Close non-modal panel
                            </button>
                        </ui-drawer-footer>
                    </ui-drawer-content>
                </ui-drawer>
            </div>
            <div class="space-y-3">
                <h3 class="font-medium">Snap points</h3>
                <ui-drawer [variant]="drawerVariant()" [snapPoints]="snapPoints" showSwipeHandle>
                    <button uiButton uiDrawerTrigger variant="outline">
                        Panel with snap points
                    </button>
                    <ui-drawer-content>
                        <ui-drawer-header>
                            <ui-drawer-title>Snap points</ui-drawer-title>
                            <ui-drawer-description>
                                Drag the handle to expand the panel or return it to its compact
                                position.
                            </ui-drawer-description>
                        </ui-drawer-header>
                        <div class="min-h-0 flex-1 overflow-y-auto p-4">
                            <div class="h-80 w-full rounded-2xl bg-muted"></div>
                        </div>
                        <ui-drawer-footer>
                            <button uiButton uiDrawerClose>Close snap points demo</button>
                        </ui-drawer-footer>
                    </ui-drawer-content>
                </ui-drawer>
            </div>
            <div class="space-y-3">
                <h3 class="font-medium">Dialog on desktop, Drawer on mobile</h3>
                @if (isMobile()) {
                    <ui-drawer [variant]="drawerVariant()" [(open)]="profileOpen">
                        <button uiButton uiDrawerTrigger variant="outline">Edit profile</button>
                        <ui-drawer-content>
                            <ui-drawer-header class="text-start">
                                <ui-drawer-title>Edit profile</ui-drawer-title>
                                <ui-drawer-description>
                                    Update the details and save your changes.
                                </ui-drawer-description>
                            </ui-drawer-header>
                            <div class="min-h-0 overflow-y-auto p-4">
                                <ng-container [ngTemplateOutlet]="profileFormTemplate" />
                            </div>
                        </ui-drawer-content>
                    </ui-drawer>
                } @else {
                    <ui-dialog [(open)]="profileOpen">
                        <button uiButton uiDialogTrigger variant="outline">Edit profile</button>
                        <ui-dialog-content maxWidth="425px">
                            <ui-dialog-header>
                                <ui-dialog-title>Edit profile</ui-dialog-title>
                                <ui-dialog-description>
                                    Update the details and save your changes.
                                </ui-dialog-description>
                            </ui-dialog-header>
                            <ng-container [ngTemplateOutlet]="profileFormTemplate" />
                        </ui-dialog-content>
                    </ui-dialog>
                }
            </div>
        </section>
        <ng-template #profileFormTemplate>
            <form class="grid items-start gap-6" (submit)="saveProfile($event)">
                <label class="grid gap-3">
                    Email
                    <input
                        uiInput
                        class="h-9 min-w-0 rounded-md border bg-transparent px-3 text-base md:text-sm"
                        type="email"
                        autocomplete="email"
                        [formField]="profileForm.email"
                    />
                </label>
                <label class="grid gap-3">
                    Username
                    <input
                        uiInput
                        class="h-9 min-w-0 rounded-md border bg-transparent px-3 text-base md:text-sm"
                        autocomplete="username"
                        [formField]="profileForm.username"
                    />
                </label>
                <button uiButton type="submit">Save changes</button>
            </form>
        </ng-template>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrawerExamplesComponent {
    protected readonly drawerVariant = signal<UiDrawerVariant>('inset');
    private readonly toast = inject(UiToastService);
    private readonly breakpointObserver = inject(BreakpointObserver);

    /**
     * One media query controls the direction at every nesting level and the responsive overlay
     * type. toSignal unsubscribes on page destruction. SSR starts with the desktop layout.
     */
    protected readonly isMobile = toSignal(
        this.breakpointObserver.observe('(max-width: 767px)').pipe(map((state) => state.matches)),
        { initialValue: false },
    );
    protected readonly responsiveDirection = computed<UiDrawerSwipeDirection>(() =>
        this.isMobile() ? 'down' : 'right',
    );
    protected readonly deliveryOpen = signal<boolean | null>(false);
    protected readonly profileOpen = signal<boolean | null>(false);
    protected readonly sideSettings = signal({ showHandle: false });
    protected readonly sideSettingsForm = form(this.sideSettings);
    private readonly deliveryModel = signal({ time: 'asap' });
    protected readonly deliveryForm = form(this.deliveryModel);
    private readonly profileModel = signal({ email: 'anna@example.com', username: '@anna' });
    protected readonly profileForm = form(this.profileModel, (fields) => {
        required(fields.email);
        email(fields.email);
        required(fields.username);
    });
    protected readonly snapPoints: readonly UiDrawerSnapPoint[] = ['31rem', 1];
    protected readonly directions: readonly {
        value: UiDrawerSwipeDirection;
        label: string;
        description: string;
    }[] = [
        { value: 'left', label: 'Left', description: 'left' },
        { value: 'right', label: 'Right', description: 'right' },
        { value: 'down', label: 'Bottom', description: 'bottom' },
        { value: 'up', label: 'Top', description: 'top' },
    ];
    protected readonly deliveryTimes: readonly DeliveryTime[] = [
        {
            id: 'asap',
            label: 'Standard delivery',
            description: '25–35 minutes · Courier assigned',
            badge: 'Faster',
        },
        { id: '17-00', label: '17:00 – 17:15', description: 'Ready by 4:45 PM' },
        { id: '17-30', label: '17:30 – 17:45', description: 'Convenient on the way home' },
        { id: '18-00', label: '18:00 – 18:15', description: 'Popular time · High demand' },
        { id: '18-30', label: '18:30 – 18:45', description: 'Last slot before closing' },
    ];

    /**
     * Confirms the selected delivery slot and closes the controlled drawer. Accepts only known
     * options and shows the selected label in a notification.
     */
    protected confirmDelivery(): void {
        const selected = this.deliveryTimes.find((time) => time.id === this.deliveryModel().time);
        if (!selected) {
            return;
        }
        this.deliveryOpen.set(false);
        this.toast.show('Delivery time confirmed', { description: selected.label });
    }

    /**
     * Completes the form locally without reloading the page. Signal Forms validates required
     * fields and email syntax. The model persists between visits to the drawer.
     *
     * @param event Native submit event after browser validation.
     */
    protected saveProfile(event: SubmitEvent): void {
        event.preventDefault();
        if (this.profileForm().invalid()) {
            this.profileForm.email().markAsTouched();
            this.profileForm.username().markAsTouched();
            return;
        }
        this.profileOpen.set(false);
        this.toast.success('Changes saved');
    }
}

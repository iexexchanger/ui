import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Subscription, interval, timer } from 'rxjs';

import type {
    UiToastDismissReason,
    UiToastId,
    UiToastOptions,
    UiToastPosition,
    UiToastPromiseMessages,
    UiToastRecord,
    UiToastType,
    UiToastUpdate,
    UiToasterConfig,
} from './toast.types';
import { UI_TOASTER_DEFAULT_CONFIG } from './toast.types';
import { createToastId, isFiniteDuration, normalizeVisibleToasts } from './toast.utils';
import { ToastDeadlineQueue } from './toast-deadline-queue';
import { ToastProgressIndex } from './toast-progress-index';
import { buildToastRecord } from './toast-record';
import { ToastRequests } from './toast-requests';

/**
 * Update progress only when explicitly enabled. CSS smooths the ten updates per second. Ordinary
 * toasts need no interval.
 */
const TOAST_PROGRESS_TICK_MS = 100;

/** Maximum browser timer delay that fits in a signed 32-bit integer. */
const MAX_TIMER_DELAY_MS = 2_147_483_647;

/**
 * Keeps countdown state separate from the displayed toast. Deadline index changes neither notify
 * Angular nor appear in the public model.
 */
interface UiToastRuntime {
    /**
     * Absolute deadline in the shared scheduler. `null` indicates a paused countdown.
     */
    deadline: number | null;

    /**
     * Start of the current countdown segment in milliseconds.
     */
    startedAt: number;

    /**
     * Time remaining at the start of the current countdown segment.
     */
    cycleBaseRemainingMs: number;

    /**
     * Current time remaining.
     */
    remainingMs: number;
}

/**
 * Associates one Toaster's visible cards with its current channel. Owner identity allows a host to
 * detach without affecting other recipients.
 */
interface UiToastProgressView {
    readonly channel: string;
    readonly ids: ReadonlySet<UiToastId>;
}

/**
 * Manages the toast queue, independent pause conditions, and asynchronous operations. A single
 * timer handles the earliest dismissal. One shared interval updates progress only for visible
 * cards. Hidden toasts with a finite duration continue counting down without periodic writes to
 * their public objects. Destroying the service releases subscriptions and handlers.
 */
@Injectable({
    providedIn: 'root',
})
export class UiToastService {
    private readonly document = inject(DOCUMENT);
    private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

    /** Each reason for pausing must remain independent of the others. */
    private readonly positionPauses = new Map<string, Map<symbol, Set<'hover' | 'focus'>>>();
    private readonly legacyPauseOwner = Symbol();
    private readonly manualPauses = new Set<UiToastId>();
    private readonly interactionPauses = new Map<UiToastId, Set<symbol>>();
    private readonly pendingPromises = new ToastRequests(
        (id, patch) => this.update(id, patch),
        (id) => this.dismiss(id),
    );
    private readonly recordContext = {
        config: (channel: string): UiToasterConfig => this.getConfig(channel),
        paused: (id: UiToastId, position: UiToastPosition, channel: string): boolean =>
            this.shouldPause(id, position, channel),
    };
    private documentPaused = false;

    /**
     * Global toaster configuration, usually updated by `<ui-toaster />`.
     */
    private readonly configState = signal<UiToasterConfig>({
        ...UI_TOASTER_DEFAULT_CONFIG,
    });
    private readonly channelConfigs = new Map<string, UiToasterConfig>();
    private readonly configRevision = signal(0);
    private readonly progressRuntimes = new Set<UiToastId>();
    private readonly deadlines = new ToastDeadlineQueue();
    private readonly progressIndex = new ToastProgressIndex();
    private readonly visibleProgress = new Map<string, ReadonlySet<UiToastId>>();
    private readonly managedProgressChannels = new Set<string>();
    private readonly progressViews = new Map<symbol, UiToastProgressView>();
    private expirySub: Subscription | null = null;
    private scheduledExpiry: number | null = null;
    private deadlineBatchDepth = 0;

    /** Preserve creation order when replacing a toast with an existing ID. */
    private readonly records = new Map<UiToastId, UiToastRecord>();
    /**
     * Distinguishes a new toast that reuses an ID from an update to the original. The key lasts
     * until removal and survives timer changes and `update` calls.
     */
    private readonly toastLifetimes = new Map<UiToastId, symbol>();
    private readonly queueRevision = signal(0);
    private readonly clockRevision = signal(0);

    /**
     * Newest-first layout snapshot that stays stable as timers advance. Cards read the latest
     * remaining time through `getToast` so ticks never regroup the hidden queue.
     */
    public readonly layoutToasts = computed<readonly UiToastRecord[]>(() => {
        this.queueRevision();
        return [...this.records.values()].reverse();
    });

    /**
     * Read-only view of the queue. Use service methods to modify it.
     */
    public readonly toasts = computed<readonly UiToastRecord[]>(() => {
        this.queueRevision();
        this.clockRevision();
        return [...this.records.values()].reverse();
    });

    /**
     * Looks up the current toast in constant time and tracks timer changes reactively. Reading a
     * single visible card never materializes the whole queue.
     * @param id Toast ID. A dismissed toast has no result.
     */
    public getToast(id: UiToastId): UiToastRecord | undefined {
        this.queueRevision();
        this.clockRevision();
        return this.records.get(id);
    }

    /**
     * Countdown data keyed by toast ID. Absolute deadlines and calculated remaining times stay
     * outside the layout snapshot.
     */
    private readonly runtimes = new Map<UiToastId, UiToastRuntime>();

    /**
     * Shared interval for optional progress bars on visible, active toasts. Stops when no
     * remaining time needs to be displayed.
     */
    private progressSub: Subscription | null = null;

    /** Attaches visibility listeners and releases timers when the application is destroyed. */
    public constructor() {
        /** Pauses all toasts when the tab is hidden, preserving their remaining time. */
        const onVisibilityChange = (): void => this.setDocumentPaused(this.document.hidden);
        /** Pauses timers when the window loses focus, even if the tab stays visible. */
        const onBlur = (): void => this.setDocumentPaused(true);
        /** Resumes timers on window focus only if the tab is visible. */
        const onFocus = (): void => this.setDocumentPaused(this.document.hidden);
        if (this.isBrowser) {
            this.documentPaused = this.document.hidden;
            this.document.addEventListener('visibilitychange', onVisibilityChange);
            this.document.defaultView?.addEventListener('blur', onBlur);
            this.document.defaultView?.addEventListener('focus', onFocus);
        }
        inject(DestroyRef).onDestroy(() => {
            this.document.removeEventListener('visibilitychange', onVisibilityChange);
            this.document.defaultView?.removeEventListener('blur', onBlur);
            this.document.defaultView?.removeEventListener('focus', onFocus);
            this.clearAll();
            this.progressViews.clear();
            this.managedProgressChannels.clear();
        });
    }

    /**
     * Returns defaults for new toasts in a channel. An empty ID preserves the original global
     * Toast behavior.
     * @param toasterId Recipient ID or an empty string.
     */
    public getConfig(toasterId = ''): UiToasterConfig {
        if (!toasterId) return this.configState();
        this.configRevision();
        return this.channelConfigs.get(toasterId) ?? { ...UI_TOASTER_DEFAULT_CONFIG };
    }

    /**
     * Checks whether a component or facade has initialized the channel. The facade uses this to
     * preserve existing defaults.
     * @param toasterId ID of the named recipient.
     */
    public hasConfig(toasterId: string): boolean {
        return !toasterId || this.channelConfigs.has(toasterId);
    }

    /**
     * Updates defaults without restarting existing toasts. A `progressBar` change refreshes the
     * index of active progress timers.
     * @param patch Defaults to change without overriding existing cards' settings.
     * @param toasterId Destination channel. An empty string selects the global Toast
     *   configuration.
     */
    public setConfig(patch: Partial<UiToasterConfig>, toasterId = ''): void {
        if (toasterId) {
            this.channelConfigs.set(toasterId, { ...this.getConfig(toasterId), ...patch });
            this.configRevision.update((revision) => revision + 1);
        } else {
            this.configState.update((current) => ({ ...current, ...patch }));
        }
        this.refreshChannelProgress(toasterId);
    }

    /**
     * Reports which progress bars are visible in a mounted Toaster. Excludes buffered cards beyond
     * the limit and combines visible sets across owners of the same channel. Releasing the last
     * owner prevents the channel's progress timer from running without a visible host.
     *
     * @internal Called by Toaster after measuring the available height.
     * @param owner Stable identity of the mounted recipient.
     * @param channel Current channel for this recipient.
     * @param ids IDs of visible cards, excluding the hidden buffer.
     */
    public setProgressVisibility(owner: symbol, channel: string, ids: readonly UiToastId[]): void {
        const previous = this.progressViews.get(owner);
        this.managedProgressChannels.add(channel);
        this.progressViews.set(owner, { channel, ids: new Set(ids) });
        if (previous && previous.channel !== channel) this.refreshChannelProgress(previous.channel);
        this.refreshChannelProgress(channel);
    }

    /**
     * Clears visibility for this recipient only, preserving other channels and deadlines. Repeated
     * cleanup is safe and never restarts the former host's fallback timer.
     *
     * @internal Called when Toaster is destroyed.
     * @param owner Stable identity of the departing recipient.
     */
    public releaseProgressVisibility(owner: symbol): void {
        const previous = this.progressViews.get(owner);
        if (!previous) return;
        this.progressViews.delete(owner);
        this.refreshChannelProgress(previous.channel);
    }

    /**
     * Updates the bounded set of timers for one channel without scanning hidden entries. Until the
     * first Toaster mounts, the service uses `visibleToasts` at each position.
     */
    private refreshChannelProgress(channel: string): void {
        for (const id of this.visibleProgress.get(channel) ?? []) {
            this.progressRuntimes.delete(id);
        }
        const ids = new Set<UiToastId>();
        const config = this.getConfig(channel);
        if (config.progressBar) {
            for (const view of this.progressViews.values()) {
                if (view.channel === channel) {
                    for (const id of view.ids) ids.add(id);
                }
            }
            if (!this.managedProgressChannels.has(channel)) {
                const limit = normalizeVisibleToasts(config.visibleToasts);
                for (const id of this.progressIndex.visible(channel, limit)) ids.add(id);
            }
        }
        this.visibleProgress.set(channel, ids);
        for (const id of ids) this.syncRuntimeProgress(id);
        this.syncProgressTicker();
        if (this.progressSub) this.tickProgressRuntimes();
    }

    /**
     * Creates a standard toast or updates the entry with the supplied ID. Returns the ID for later
     * updates, pauses, or dismissal.
     */
    public show(title: string, options: UiToastOptions = {}): UiToastId {
        return this.createOrUpdateToast('default', title, options);
    }

    /**
     * Reports successful completion with a success icon. Options can override placement, duration,
     * content, and actions.
     */
    public success(title: string, options: UiToastOptions = {}): UiToastId {
        return this.createOrUpdateToast('success', title, options);
    }

    /**
     * Displays an informational toast and returns its ID.
     */
    public info(title: string, options: UiToastOptions = {}): UiToastId {
        return this.createOrUpdateToast('info', title, options);
    }

    /**
     * Displays a warning with the corresponding icon and status color.
     */
    public warning(title: string, options: UiToastOptions = {}): UiToastId {
        return this.createOrUpdateToast('warning', title, options);
    }

    /**
     * Displays an error announced to assistive technologies through the `alert` role.
     */
    public error(title: string, options: UiToastOptions = {}): UiToastId {
        return this.createOrUpdateToast('error', title, options);
    }

    /**
     * Displays a loading toast indefinitely. Ignores the supplied duration. A countdown can begin
     * only after the toast changes to another type.
     */
    public loading(title: string, options: UiToastOptions = {}): UiToastId {
        return this.createOrUpdateToast('loading', title, {
            ...options,
            duration: Number.POSITIVE_INFINITY,
        });
    }

    /**
     * Renders a custom Angular template with a typed toast context. The template can dismiss or
     * update only its own toast.
     */
    public custom(
        template: NonNullable<UiToastOptions['template']>,
        options: UiToastOptions = {},
    ): UiToastId {
        return this.createOrUpdateToast('default', options.title ?? null, {
            ...options,
            template,
        });
    }

    /**
     * Applies a partial update and restarts the duration countdown. Explicit `null` clears an
     * optional field. Omitting it preserves the current value. Leaving the loading state restores
     * a normal duration and preserves all pause conditions.
     */
    public update(id: UiToastId, patch: UiToastUpdate): void {
        const current = this.findToast(id);

        if (!current) {
            return;
        }

        this.storeRecord(buildToastRecord(id, patch, this.recordContext, current), current);
    }

    /**
     * Dismisses one toast, or a snapshot of the entire queue if no ID is supplied. Runs callbacks
     * after removal so repeated dismissal is safe.
     */
    public dismiss(id?: UiToastId, reason: UiToastDismissReason = 'programmatic'): void {
        if (typeof id === 'number') {
            this.dismissOne(id, reason);

            return;
        }

        const removed = this.toasts();
        this.clearAll();
        // Run handlers after removing the entire queue. Toasts created
        // by a handler remain outside this dismissal operation.
        for (const toast of removed) {
            this.notifyDismissed(toast, reason);
        }
    }

    /**
     * Captures a dismissal for the current toast instance before invoking an external callback.
     * Updates preserve the action. Removing and recreating a toast with the same ID turns it into
     * a safe no-op.
     *
     * @internal Binds automatic dismissal to the original toast.
     * @param id Toast ID before the caller's handler runs.
     * @param reason Reason to report when dismissing the original toast.
     * @returns An idempotent action without timers or subscriptions.
     */
    public captureDismiss(
        id: UiToastId,
        reason: UiToastDismissReason = 'programmatic',
    ): () => void {
        const lifetime = this.toastLifetimes.get(id);
        return (): void => {
            if (lifetime !== undefined && this.toastLifetimes.get(id) === lifetime) {
                this.dismiss(id, reason);
            }
        };
    }

    /**
     * Dismisses a snapshot of one channel, preserving other recipients' entries and any new toasts
     * created by callbacks.
     * @param toasterId Recipient ID. An empty string selects Toast.
     */
    public dismissToaster(toasterId: string): void {
        const ids: UiToastId[] = [];
        for (const toast of this.records.values()) {
            if ((toast.toasterId ?? '') === toasterId) ids.push(toast.id);
        }
        this.dismissMany(ids);
    }

    /**
     * Removes the selected snapshot before running any user callbacks. Each ID is processed once.
     * Toasts created by callbacks stay in the queue even if they reuse an ID.
     * @param ids Selected toast IDs across channels.
     * @param reason Reason passed to the matching lifecycle handler.
     */
    public dismissMany(ids: readonly UiToastId[], reason: UiToastDismissReason = 'programmatic'): void {
        const removed: UiToastRecord[] = [];
        for (const id of new Set(ids)) {
            const toast = this.findToast(id);
            if (toast) removed.push(toast);
        }
        for (const toast of removed) this.removeToastState(toast.id);
        for (const toast of removed) this.notifyDismissed(toast, reason);
    }

    /**
     * Manually pauses a toast, preserving its remaining time. Repeated calls are safe. Use
     * `resume` to release this pause.
     */
    public pause(id: UiToastId): void {
        if (!this.findToast(id)) {
            return;
        }
        this.manualPauses.add(id);
        this.pauseRuntime(id);
    }

    /**
     * Holds a pause for one interaction and returns a release function. Each owner gets a separate
     * key so ending a swipe cannot clear a manual pause, focus hold, or another interaction.
     * Repeated release is safe.
     */
    public pauseForInteraction(id: UiToastId): () => void {
        const key = Symbol();
        const reasons = this.interactionPauses.get(id) ?? new Set<symbol>();
        if (this.findToast(id)) {
            reasons.add(key);
            this.interactionPauses.set(id, reasons);
            this.pauseRuntime(id);
        }

        return () => {
            if (this.interactionPauses.get(id) !== reasons || !reasons.delete(key)) {
                return;
            }
            if (reasons.size === 0) {
                this.interactionPauses.delete(id);
            }
            this.resumeRuntime(id);
        };
    }

    /** Pausing again preserves the remaining time without subtracting elapsed time twice. */
    private pauseRuntime(id: UiToastId): void {
        const runtime = this.runtimes.get(id);
        const toast = this.findToast(id);

        if (!toast || toast.isPaused) {
            return;
        }
        if (!runtime) {
            this.patchToastRuntimeFields(id, { isPaused: true });
            return;
        }

        const elapsed = Math.max(0, Date.now() - runtime.startedAt);
        const nextRemainingMs = Math.max(0, runtime.cycleBaseRemainingMs - elapsed);

        this.stopAutoCloseDeadline(id);

        runtime.remainingMs = nextRemainingMs;
        runtime.cycleBaseRemainingMs = nextRemainingMs;

        this.runtimes.set(id, runtime);

        this.patchToastRuntimeFields(id, {
            remainingMs: nextRemainingMs,
            isPaused: true,
        });
        this.syncProgressTicker();
    }

    /**
     * Releases only the manual pause. Hover, focus, hidden tabs, and active gestures keep the
     * timer paused until their own conditions clear.
     */
    public resume(id: UiToastId): void {
        this.manualPauses.delete(id);
        this.resumeRuntime(id);
    }

    /** Resumes the countdown only after all independent pause conditions clear. */
    private resumeRuntime(id: UiToastId): void {
        const toast = this.findToast(id);

        if (!toast || !toast.isPaused || this.shouldPause(id, toast.position)) {
            return;
        }
        if (!isFiniteDuration(toast.duration) || !this.isBrowser) {
            this.patchToastRuntimeFields(id, { isPaused: false });
            return;
        }

        const nextRemainingMs = toast.remainingMs ?? toast.duration;

        if (nextRemainingMs <= 0) {
            this.dismiss(id, 'auto');
            return;
        }

        this.patchToastRuntimeFields(id, {
            isPaused: false,
        });

        this.startRuntime(id, nextRemainingMs);
    }

    /**
     * Tracks one owner's pause at a single position in one channel. Destroying another Toaster
     * cannot release this owner's hover or focus hold.
     *
     * @param position Original toast position before mobile stacks merge.
     * @param paused Whether to apply or release this owner's pause.
     * @param reason Interaction independent of manual and system pauses.
     * @param toasterId Recipient channel. An empty string selects the original Toast channel.
     * @param owner Unique key of the mounted component.
     */
    public setPositionPaused(
        position: UiToastPosition,
        paused: boolean,
        reason: 'hover' | 'focus',
        toasterId = '',
        owner = this.legacyPauseOwner,
    ): void {
        const key = JSON.stringify([toasterId, position]);
        const owners = this.positionPauses.get(key) ?? new Map<symbol, Set<'hover' | 'focus'>>();
        const reasons = owners.get(owner) ?? new Set<'hover' | 'focus'>();
        if (reasons.has(reason) === paused) {
            return;
        }
        if (paused) {
            reasons.add(reason);
        } else {
            reasons.delete(reason);
        }
        if (reasons.size > 0) {
            owners.set(owner, reasons);
        } else {
            owners.delete(owner);
        }
        if (owners.size > 0) this.positionPauses.set(key, owners);
        else this.positionPauses.delete(key);
        this.reconcilePauses(position, toasterId);
    }

    /** Stop counting down while the tab is hidden or the window lacks focus. */
    private setDocumentPaused(paused: boolean): void {
        if (paused === this.documentPaused) {
            return;
        }
        this.documentPaused = paused;
        this.reconcilePauses();
    }

    /**
     * Combines independent pause conditions for the toast's destination. New toasts supply their
     * channel explicitly because the index does not yet contain them.
     */
    private shouldPause(id: UiToastId, position: UiToastPosition, toasterId?: string): boolean {
        const channel = toasterId ?? this.records.get(id)?.toasterId ?? '';
        return (
            this.documentPaused ||
            this.manualPauses.has(id) ||
            this.interactionPauses.has(id) ||
            this.positionPauses.has(JSON.stringify([channel, position]))
        );
    }

    /**
     * Reconciles pauses in one pass through the index with a single timer version update. Layout
     * order and content stay unchanged, so hidden toast progress never forces Toaster to regroup
     * the entire queue.
     */
    private reconcilePauses(position?: UiToastPosition, toasterId?: string): void {
        const now = Date.now();
        let changed = false;
        for (const toast of this.records.values()) {
            if (position && toast.position !== position) {
                continue;
            }
            if (toasterId !== undefined && (toast.toasterId ?? '') !== toasterId) continue;
            const paused = this.shouldPause(toast.id, toast.position);
            const runtime = this.runtimes.get(toast.id);
            if (paused === toast.isPaused) {
                continue;
            }
            changed = true;
            if (!runtime) {
                this.records.set(toast.id, { ...toast, isPaused: paused });
                continue;
            }
            this.deadlines.delete(toast.id);
            runtime.deadline = null;
            if (paused) {
                runtime.remainingMs = Math.max(
                    0,
                    runtime.cycleBaseRemainingMs - Math.max(0, now - runtime.startedAt),
                );
                runtime.cycleBaseRemainingMs = runtime.remainingMs;
            } else {
                runtime.startedAt = now;
                runtime.cycleBaseRemainingMs = runtime.remainingMs;
                runtime.deadline = now + runtime.remainingMs;
                this.deadlines.set(toast.id, runtime.deadline);
            }
            this.records.set(toast.id, { ...toast, remainingMs: runtime.remainingMs, isPaused: paused });
            this.syncRuntimeProgress(toast.id);
        }
        if (changed) this.clockRevision.update((revision) => revision + 1);
        this.syncExpiryTimer();
        this.syncProgressTicker();
    }

    /**
     * Shows a loading toast and updates the same card with an asynchronous result. The returned
     * promise preserves the result or error, including factory errors. A stale request cannot
     * update a dismissed toast or one owned by a newer request.
     */
    public promise<TValue>(
        promiseOrFactory: Promise<TValue> | (() => Promise<TValue>),
        messages: UiToastPromiseMessages<TValue>,
        options: UiToastOptions = {},
    ): Promise<TValue> {
        const loadingOptions: UiToastOptions = {
            ...options,
            description: messages.loadingDescription ?? options.description ?? null,
        };

        const toastId = this.loading(messages.loading, loadingOptions);
        return this.pendingPromises.track(toastId, promiseOrFactory, messages, () =>
            this.resolvePromiseDuration(toastId, options),
        );
    }

    /**
     * Resolves the duration for a completed operation using the toast's current destination. An
     * explicit `duration` takes precedence. A toast moved while loading uses its new channel's
     * defaults.
     */
    private resolvePromiseDuration(id: UiToastId, options: UiToastOptions): number {
        const toasterId = this.records.get(id)?.toasterId ?? options.toasterId;
        return options.duration ?? this.getConfig(toasterId).duration;
    }

    /**
     * Clears the queue without invoking dismissal handlers. Releases timers, per-toast pauses, and
     * pending request associations.
     */
    public clearAll(): void {
        this.expirySub?.unsubscribe();
        this.expirySub = null;
        this.scheduledExpiry = null;
        this.deadlines.clear();
        this.runtimes.clear();
        this.progressIndex.clear();
        this.visibleProgress.clear();
        this.progressRuntimes.clear();
        this.stopProgressTicker();

        if (this.records.size > 0) {
            this.records.clear();
            this.queueRevision.update((revision) => revision + 1);
        }
        this.manualPauses.clear();
        this.interactionPauses.clear();
        this.pendingPromises.clear();
        this.toastLifetimes.clear();
    }

    /**
     * Creates a full model from defaults or updates an existing ID. Checks generated IDs for
     * collisions with caller-supplied IDs.
     */
    private createOrUpdateToast(
        type: UiToastType,
        explicitTitle: string | null,
        options: UiToastOptions,
    ): UiToastId {
        let id = options.id ?? createToastId();
        // Explicit IDs can collide with values from the ID counter.
        if (options.id === undefined) {
            while (this.findToast(id)) {
                id = createToastId();
            }
        }
        const existing = this.findToast(id);

        if (existing) {
            // Showing a new toast under the same ID invalidates the previous
            // request. Moving it with update keeps the request active.
            this.pendingPromises.detach(id);
        } else {
            this.toastLifetimes.set(id, Symbol());
        }

        const patch: UiToastUpdate = {
            ...options,
            type,
            title: explicitTitle ?? options.title ?? existing?.title ?? null,
        };
        this.storeRecord(buildToastRecord(id, patch, this.recordContext, existing), existing);
        return id;
    }

    /**
     * Publishes a toast to the layout, index, and timer together. Moving between channels
     * refreshes both visible sets.
     * @param toast Complete model including pause state.
     * @param previous Original destination when updating an existing ID.
     */
    private storeRecord(toast: UiToastRecord, previous?: UiToastRecord): void {
        const channel = toast.toasterId ?? '';
        this.records.set(toast.id, toast);
        this.progressIndex.set(toast.id, channel, toast.position);
        this.queueRevision.update((revision) => revision + 1);
        this.scheduleAutoClose(toast);
        if (previous && (previous.toasterId ?? '') !== channel) {
            this.refreshChannelProgress(previous.toasterId ?? '');
        }
        this.refreshChannelProgress(channel);
    }

    /**
     * Removes one toast and releases its resources before running the dismissal handler.
     */
    private dismissOne(id: UiToastId, reason: UiToastDismissReason): void {
        const toast = this.removeToastState(id);
        if (toast) this.notifyDismissed(toast, reason);
    }

    /**
     * Removes a toast and its resources without running user code. Bulk dismissal removes the
     * entire snapshot before callbacks run, so new toasts that reuse IDs survive the old
     * operation.
     * @returns Removed model for a single deferred notification to the caller.
     */
    private removeToastState(id: UiToastId): UiToastRecord | undefined {
        const toast = this.findToast(id);
        if (!toast) return undefined;
        this.clearRuntime(id);
        this.manualPauses.delete(id);
        this.interactionPauses.delete(id);
        this.pendingPromises.detach(id);
        this.toastLifetimes.delete(id);

        // Remove the toast first so the handler can safely call dismiss again.
        this.records.delete(id);
        this.progressIndex.delete(id);
        this.queueRevision.update((revision) => revision + 1);
        this.refreshChannelProgress(toast.toasterId ?? '');

        return toast;
    }

    /** Runs the matching handler after removing the toast from state. */
    private notifyDismissed(toast: UiToastRecord, reason: UiToastDismissReason): void {
        if (reason === 'auto') {
            toast.onAutoClose?.(toast);
        } else {
            toast.onDismiss?.(toast);
        }
    }

    /**
     * Restarts the countdown for an updated entry. Server rendering and persistent toasts use no
     * timers.
     */
    private scheduleAutoClose(toast: UiToastRecord): void {
        this.clearRuntime(toast.id);

        if (!this.isBrowser || !isFiniteDuration(toast.duration)) {
            return;
        }

        this.startRuntime(toast.id, toast.remainingMs ?? toast.duration);
    }

    /**
     * Starts a countdown with the specified time remaining and respects active pauses. The
     * absolute deadline and remaining time stay separate from the public toast model.
     */
    private startRuntime(id: UiToastId, initialRemainingMs: number): void {
        this.clearRuntime(id);

        const runtime: UiToastRuntime = {
            deadline: null,
            startedAt: Date.now(),
            cycleBaseRemainingMs: initialRemainingMs,
            remainingMs: initialRemainingMs,
        };

        const toast = this.findToast(id);
        const paused = toast ? this.shouldPause(id, toast.position) : false;
        if (!paused) {
            runtime.deadline = runtime.startedAt + initialRemainingMs;
            this.deadlines.set(id, runtime.deadline);
        }

        this.runtimes.set(id, runtime);
        this.syncExpiryTimer();
        this.syncRuntimeProgress(id);
        this.syncProgressTicker();

        this.patchToastRuntimeFields(id, {
            remainingMs: initialRemainingMs,
            isPaused: paused,
        });
    }

    /**
     * Schedules one browser timer for the earliest deadline in the indexed heap. Splits long
     * delays into supported intervals to avoid early dismissal. Adding a later deadline leaves the
     * current timer in place.
     */
    private syncExpiryTimer(): void {
        if (this.deadlineBatchDepth > 0) return;
        const next = this.deadlines.peek();
        if (this.expirySub && this.scheduledExpiry === next?.at) return;
        this.expirySub?.unsubscribe();
        this.expirySub = null;
        this.scheduledExpiry = null;
        if (!next || !this.isBrowser) return;
        this.scheduledExpiry = next.at;
        const delay = Math.min(Math.max(0, next.at - Date.now()), MAX_TIMER_DELAY_MS);
        this.expirySub = timer(delay).subscribe(() => {
            this.expirySub = null;
            this.scheduledExpiry = null;
            this.flushExpiredToasts();
        });
    }

    /**
     * Dismisses expired toasts in order and rereads the queue after each callback. A callback can
     * extend, remove, or recreate a neighboring entry, invalidating its old deadline. Each batch
     * uses its start time as the cutoff. A deadline added by a long callback waits for the next
     * browser task after the callback's microtasks.
     *
     * After a user callback, process the next deadline in a separate task as well. The callback's
     * microtasks may change an existing neighbor with the same deadline. Bulk expiration otherwise
     * avoids intermediate timers.
     */
    private flushExpiredToasts(): void {
        const cutoff = Date.now();
        this.deadlineBatchDepth += 1;
        try {
            let next = this.deadlines.peek();
            while (next && next.at <= cutoff) {
                const hasUserCallback = typeof this.records.get(next.id)?.onAutoClose === 'function';
                this.deadlines.delete(next.id);
                this.dismiss(next.id, 'auto');
                if (hasUserCallback) break;
                next = this.deadlines.peek();
            }
        } finally {
            this.deadlineBatchDepth -= 1;
            this.syncExpiryTimer();
        }
    }

    /**
     * Updates one entry in the active progress index in constant time. Ticks and insertions skip
     * entries unrelated to progress.
     */
    private syncRuntimeProgress(id: UiToastId): void {
        const runtime = this.runtimes.get(id);
        const toast = this.records.get(id);
        if (
            runtime && runtime.deadline !== null && toast &&
            this.visibleProgress.get(toast.toasterId ?? '')?.has(id) &&
            this.getConfig(toast.toasterId).progressBar
        ) {
            this.progressRuntimes.add(id);
        } else {
            this.progressRuntimes.delete(id);
        }
    }

    /**
     * Synchronizes the shared interval with the active progress index without rescanning the queue
     * on each insertion.
     */
    private syncProgressTicker(): void {
        if (this.progressRuntimes.size > 0) this.ensureProgressTicker();
        else this.stopProgressTicker();
    }

    /**
     * Looks up a toast directly in the index in constant time. Skips creating a public snapshot
     * and returns `undefined` after dismissal.
     */
    private findToast(id: UiToastId): UiToastRecord | undefined {
        return this.records.get(id);
    }

    /**
     * Removes the automatic dismissal deadline and saves the calculated remaining time for a
     * pause.
     */
    private stopAutoCloseDeadline(id: UiToastId): void {
        const runtime = this.runtimes.get(id);

        if (!runtime) {
            return;
        }

        runtime.deadline = null;
        this.deadlines.delete(id);
        this.progressRuntimes.delete(id);
        this.syncExpiryTimer();
    }

    /**
     * Removes a toast's deadline and stops the shared progress timer when the last deadline is
     * gone.
     */
    private clearRuntime(id: UiToastId): void {
        this.stopAutoCloseDeadline(id);
        this.runtimes.delete(id);
        this.progressRuntimes.delete(id);

        // Keep paused countdowns for resume. When the last active toast
        // leaves, the queue may still contain entries, but none need ticks.
        // Stop immediately instead of waiting another 100 ms.
        // Check only while the ticker runs so clearing a paused queue
        // never rescans every remaining countdown on each removal.
        if (this.progressSub !== null) {
            this.syncProgressTicker();
        }
    }

    /**
     * Updates only remaining time and pause state. The narrow patch type prevents accidental
     * changes to toast content or identity.
     */
    private patchToastRuntimeFields(
        id: UiToastId,
        patch: Partial<Pick<UiToastRecord, 'remainingMs' | 'isPaused'>>,
    ): void {
        const current = this.records.get(id);
        if (!current) return;
        const next = { ...current, ...patch };
        if (next.remainingMs === current.remainingMs && next.isPaused === current.isPaused) return;
        this.records.set(id, next);
        this.clockRevision.update((revision) => revision + 1);
    }

    /**
     * Starts a single shared interval only when progress is enabled. Ordinary toasts need no
     * periodic signal updates.
     */
    private ensureProgressTicker(): void {
        if (this.progressSub || this.progressRuntimes.size === 0) {
            return;
        }

        this.progressSub = interval(TOAST_PROGRESS_TICK_MS).subscribe(() => {
            this.tickProgressRuntimes();
        });

        this.tickProgressRuntimes();
    }

    /**
     * Stops the shared interval. Repeated calls are safe.
     */
    private stopProgressTicker(): void {
        this.progressSub?.unsubscribe();
        this.progressSub = null;
    }

    /**
     * Calculates remaining time for visible toasts and updates the signal in one pass. Paused
     * entries preserve their time. Stops the interval when no active countdowns remain.
     */
    private tickProgressRuntimes(): void {
        if (this.runtimes.size === 0) {
            this.stopProgressTicker();
            return;
        }

        const now = Date.now();
        const remainingById = new Map<UiToastId, number>();
        const staleIds: UiToastId[] = [];
        let hasRunningRuntime = false;

        for (const id of this.progressRuntimes) {
            const runtime = this.runtimes.get(id);
            const toast = this.records.get(id);

            if (!toast || !runtime) {
                staleIds.push(id);
                continue;
            }

            if (toast.isPaused) {
                continue;
            }

            hasRunningRuntime = true;

            const elapsed = Math.max(0, now - runtime.startedAt);
            const nextRemainingMs = Math.max(0, runtime.cycleBaseRemainingMs - elapsed);

            if (nextRemainingMs === runtime.remainingMs) {
                continue;
            }

            runtime.remainingMs = nextRemainingMs;
            remainingById.set(id, nextRemainingMs);
        }

        for (const id of staleIds) {
            this.clearRuntime(id);
        }

        if (!hasRunningRuntime) {
            this.stopProgressTicker();
            return;
        }

        if (remainingById.size === 0) {
            return;
        }

        this.patchToastRemainingFields(remainingById);
    }

    /**
     * Commits calculated times in one signal write and retains references to unchanged toasts.
     */
    private patchToastRemainingFields(remainingById: ReadonlyMap<UiToastId, number>): void {
        for (const [id, remainingMs] of remainingById) {
            const current = this.records.get(id);
            if (current) this.records.set(id, { ...current, remainingMs });
        }
        this.clockRevision.update((revision) => revision + 1);
    }
}

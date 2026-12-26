import { registerUiLayer } from '../overlay/layer.directive';
import type { UiText } from '../../utils/locale';
import type { UiLeaveDecision, UiLeaveRequest } from './changes';
import type { UiHost } from './host';

/**
 * Use the browser's modal layer for keyboard containment, background inertness and focus
 * restoration. Only fixed labels enter textContent. Unsupported hosts keep the editor open.
 */
export function askToLeave(
    documentRef: Document,
    text: UiText,
    request: UiLeaveRequest,
    host: UiHost | null,
): Promise<UiLeaveDecision> {
    const dialog = documentRef.createElement('dialog');
    if (request.signal.aborted || !dialog.showModal) return Promise.resolve('cancel');
    const title = text(
        'ui.changes.title',
        'Save changes?',
        'Save changes?',
        'Сохранить изменения?',
    );
    dialog.setAttribute('aria-label', title);
    dialog.dataset['slot'] = 'unsaved-changes';
    dialog.className =
        'm-auto max-w-[min(28rem,94vw)] rounded-xl border bg-background p-5 text-foreground shadow-lg backdrop:bg-black/40';
    const heading = documentRef.createElement('h2');
    heading.textContent = title;
    heading.className = 'mb-4 text-lg font-medium';
    const actions = documentRef.createElement('div');
    actions.className = 'flex flex-wrap gap-2';
    dialog.append(heading, actions);
    return new Promise((resolve) => {
        const release = registerUiLayer(dialog);
        let back: (() => void) | undefined;
        let finished = false;
        /**
         * Remove handlers on every terminal path, including owner destruction.
         */
        function finish(choice: UiLeaveDecision): void {
            if (finished) return;
            finished = true;
            request.signal.removeEventListener('abort', cancel);
            back?.();
            release();
            if (dialog.open) dialog.close();
            dialog.remove();
            resolve(choice);
        }
        /**
         * Treat Escape, native Back and teardown as cancel.
         */
        function cancel(): boolean {
            finish('cancel');
            return true;
        }
        /**
         * Append a native action in tab order. Translate at the call site so the
         * message inventory can collect each literal ID and both fallbacks.
         */
        function button(choice: UiLeaveDecision, label: string): void {
            const control = documentRef.createElement('button');
            control.type = 'button';
            control.textContent = label;
            control.className =
                'min-h-11 rounded-md border px-3 text-sm hover:bg-muted focus-visible:ring-2';
            control.addEventListener('click', () => finish(choice));
            actions.append(control);
        }
        button(
            'cancel',
            text(
                'ui.changes.cancel',
                'Continue editing',
                'Continue editing',
                'Продолжить редактирование',
            ),
        );
        button('discard', text('ui.changes.discard', 'Discard', 'Discard', 'Не сохранять'));
        if (request.canSave) {
            button('save', text('ui.changes.save', 'Save', 'Save', 'Сохранить'));
        }
        dialog.addEventListener('cancel', cancel);
        request.signal.addEventListener('abort', cancel, { once: true });
        try {
            back = host?.listenBack(cancel);
            documentRef.body.append(dialog);
            dialog.showModal();
        } catch {
            cancel();
        }
    });
}

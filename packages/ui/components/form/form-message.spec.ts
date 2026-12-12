import {Component, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {
    UiFormControlDirective,
    UiFormDescriptionComponent,
    UiFormFieldComponent,
    UiFormItemComponent,
    UiFormMessageComponent,
} from '@ui/components/form';

@Component({
    imports: [UiFormFieldComponent, UiFormItemComponent, UiFormMessageComponent],
    template: `<ui-form-field [error]="error()">
        <ui-form-item>
            <ui-form-message>{{ customText() }}</ui-form-message>
        </ui-form-item>
    </ui-form-field>`,
})
class ProjectedMessageHostComponent {
    readonly error = signal<string | null>('Backend error');
    readonly customText = signal('Custom message');
}

@Component({
    imports: [UiFormFieldComponent, UiFormItemComponent, UiFormMessageComponent],
    template: `<ui-form-field error="Backend error">
        <ui-form-item>
            <ui-form-message>
                @if (showContent()) {
                    <strong>Custom element</strong>
                }
            </ui-form-message>
        </ui-form-item>
    </ui-form-field>`,
})
class ConditionalMessageHostComponent {
    readonly showContent = signal(false);
}

@Component({
    imports: [
        UiFormControlDirective,
        UiFormDescriptionComponent,
        UiFormFieldComponent,
        UiFormItemComponent,
        UiFormMessageComponent,
    ],
    template: `<ui-form-field error="Backend error">
        <ui-form-item>
            <input uiFormControl aria-describedby="external-help" />
            @if (showDescription()) {
                <ui-form-description [id]="descriptionId()">Description</ui-form-description>
            }
            @if (showMessage()) {
                <ui-form-message [id]="messageId()" />
            }
        </ui-form-item>
    </ui-form-field>`,
})
class MessageIdsHostComponent {
    readonly descriptionId = signal<string | null>('description-a');
    readonly messageId = signal<string | null>('message-a');
    readonly showDescription = signal(true);
    readonly showMessage = signal(true);
}

describe('Form Message custom content projection', () => {
    it('shows custom text in place of the server fallback on first render', async () => {
        const fixture = TestBed.createComponent(ProjectedMessageHostComponent);
        await fixture.whenStable();
        const message = fixture.nativeElement.querySelector('ui-form-message') as HTMLElement;

        expect(message.textContent?.trim()).toBe('Custom message');
        expect(message.querySelector('[data-ui-form-message-fallback]')).toBeNull();
        expect(message.style.display).not.toBe('none');
    });

    it('switches the fallback as projected text clears and returns', async () => {
        const fixture = TestBed.createComponent(ProjectedMessageHostComponent);
        await fixture.whenStable();
        const message = fixture.nativeElement.querySelector('ui-form-message') as HTMLElement;

        // Empty text cannot replace an error. The observer must distinguish fallback text from
        // projected content.
        fixture.componentInstance.customText.set('   ');
        await fixture.whenStable();
        expect(message.textContent?.trim()).toBe('Backend error');
        expect(message.querySelector('[data-ui-form-message-fallback]')).not.toBeNull();

        fixture.componentInstance.customText.set('Updated custom message');
        await fixture.whenStable();
        expect(message.textContent?.trim()).toBe('Updated custom message');
        expect(message.querySelector('[data-ui-form-message-fallback]')).toBeNull();
    });

    it('detects a conditionally added element and restores the fallback after removal', async () => {
        const fixture = TestBed.createComponent(ConditionalMessageHostComponent);
        await fixture.whenStable();
        const message = fixture.nativeElement.querySelector('ui-form-message') as HTMLElement;
        expect(message.textContent?.trim()).toBe('Backend error');

        fixture.componentInstance.showContent.set(true);
        await fixture.whenStable();
        expect(message.textContent?.trim()).toBe('Custom element');
        expect(message.querySelector('strong')).not.toBeNull();
        expect(message.querySelector('[data-ui-form-message-fallback]')).toBeNull();

        fixture.componentInstance.showContent.set(false);
        await fixture.whenStable();
        expect(message.textContent?.trim()).toBe('Backend error');
    });

    it('hides the custom message when the error state clears', async () => {
        const fixture = TestBed.createComponent(ProjectedMessageHostComponent);
        await fixture.whenStable();
        const message = fixture.nativeElement.querySelector('ui-form-message') as HTMLElement;

        fixture.componentInstance.error.set(null);
        await fixture.whenStable();
        expect(message.style.display).toBe('none');

        fixture.componentInstance.error.set('New backend error');
        await fixture.whenStable();
        expect(message.style.display).not.toBe('none');
        expect(message.textContent?.trim()).toBe('Custom message');
    });
});

describe('Form Description and Message ARIA ID changes', () => {
    it('updates aria-describedby with the ID and preserves the external description', async () => {
        const fixture = TestBed.createComponent(MessageIdsHostComponent);
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        expect(input.getAttribute('aria-describedby')).toBe('external-help description-a message-a');

        fixture.componentInstance.descriptionId.set('description-b');
        fixture.componentInstance.messageId.set('message-b');
        await fixture.whenStable();

        expect(input.getAttribute('aria-describedby')).toBe('external-help description-b message-b');
        expect(fixture.nativeElement.querySelector('ui-form-description').id).toBe('description-b');
        expect(fixture.nativeElement.querySelector('ui-form-message').id).toBe('message-b');
    });

    it('restores the fallback ID when the custom ID is removed', async () => {
        const fixture = TestBed.createComponent(MessageIdsHostComponent);
        await fixture.whenStable();

        fixture.componentInstance.descriptionId.set(null);
        fixture.componentInstance.messageId.set(null);
        await fixture.whenStable();

        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        const description = fixture.nativeElement.querySelector('ui-form-description') as HTMLElement;
        const message = fixture.nativeElement.querySelector('ui-form-message') as HTMLElement;
        expect(description.id).toBeTruthy();
        expect(description.id).not.toBe('description-a');
        expect(message.id).toBeTruthy();
        expect(message.id).not.toBe('message-a');
        expect(input.getAttribute('aria-describedby')).toBe(`external-help ${description.id} ${message.id}`);
    });

    it('removes updated ARIA references when components are destroyed', async () => {
        const fixture = TestBed.createComponent(MessageIdsHostComponent);
        await fixture.whenStable();
        fixture.componentInstance.descriptionId.set('description-b');
        fixture.componentInstance.messageId.set('message-b');
        await fixture.whenStable();

        // Cleanup must unregister the latest ID rather than the initial snapshot.
        fixture.componentInstance.showDescription.set(false);
        fixture.componentInstance.showMessage.set(false);
        await fixture.whenStable();

        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        expect(input.getAttribute('aria-describedby')).toBe('external-help');
        expect(fixture.nativeElement.querySelector('ui-form-description')).toBeNull();
        expect(fixture.nativeElement.querySelector('ui-form-message')).toBeNull();
    });
});

import { Clipboard } from '@angular/cdk/clipboard';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { firstValueFrom, Subject } from 'rxjs';
import { CodeBlockComponent } from '@demo/code-block.component';

describe('Copying code from a demo', () => {
    const originalClipboard = Object.getOwnPropertyDescriptor(window.navigator, 'clipboard');

    afterEach(() => {
        if (originalClipboard) {
            Object.defineProperty(window.navigator, 'clipboard', originalClipboard);
        } else {
            Reflect.deleteProperty(window.navigator, 'clipboard');
        }
        TestBed.resetTestingModule();
    });

    /**
     * Creates a code block with a real button and a controllable clipboard write.
     * @param writeText Browser clipboard implementation for this test.
     * @returns The stable fixture and its copy button.
     */
    async function setup(writeText: (text: string) => Promise<void>): Promise<{
        fixture: ComponentFixture<CodeBlockComponent>;
        button: HTMLButtonElement;
    }> {
        Object.defineProperty(window.navigator, 'clipboard', {
            value: { writeText },
            configurable: true,
        });
        const fixture = TestBed.createComponent(CodeBlockComponent);
        fixture.componentRef.setInput('code', '<button>Example</button>');
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const button = host.querySelector('button');
        if (!button) {
            throw new Error('Copy button is missing');
        }
        return { fixture, button };
    }

    it('confirms a successful Clipboard API write', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        const { fixture, button } = await setup(writeText);
        button.click();
        await fixture.whenStable();
        expect(writeText).toHaveBeenCalledWith('<button>Example</button>');
        expect(button.getAttribute('aria-label')).toBe('Copied');
    });

    it('keeps a pending copy confirmation from appearing on a new snippet', async () => {
        const writeResult = new Subject<void>();
        const { fixture, button } = await setup(() => firstValueFrom(writeResult));
        button.click();
        fixture.componentRef.setInput('code', '<input />');
        await fixture.whenStable();
        writeResult.next();
        await fixture.whenStable();
        expect(button.getAttribute('aria-label')).toBe('Copy code');
        expect(button.disabled).toBe(false);
    });

    it('skips the fallback write for the previous snippet after switching tabs', async () => {
        const writeResult = new Subject<void>();
        const { fixture, button } = await setup(() => firstValueFrom(writeResult));
        const fallback = vi.spyOn(TestBed.inject(Clipboard), 'copy').mockReturnValue(true);

        button.click();
        await fixture.whenStable();
        fixture.componentRef.setInput('code', '<input />');
        await fixture.whenStable();
        writeResult.error(new Error('Clipboard access denied'));
        await fixture.whenStable();
        expect(fallback).not.toHaveBeenCalled();
        expect(button.getAttribute('aria-label')).toBe('Copy code');
    });

    it('reports an error when both the Clipboard API and CDK fallback fail', async () => {
        const { fixture, button } = await setup(() => Promise.reject(new Error('Unavailable')));
        vi.spyOn(TestBed.inject(Clipboard), 'copy').mockReturnValue(false);
        button.click();
        await fixture.whenStable();
        expect(button.getAttribute('aria-label')).toBe('Copy code');
        expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
            'Unable to copy',
        );
    });
});

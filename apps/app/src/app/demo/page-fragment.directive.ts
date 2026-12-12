import { PlatformLocation } from '@angular/common';
import { Directive, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Links a native anchor to a section in the current document. Preserves the path, query
 * parameters, and deployment prefix even inside a preview whose host controls the URL. The
 * browser handles scrolling and focus.
 */
@Directive({
    selector: 'a[iexPageFragment]',
    host: { '[attr.href]': 'href()' },
})
export class PageFragmentDirective {
    readonly fragment = input.required<string>({ alias: 'iexPageFragment' });
    private readonly location = inject(PlatformLocation);
    private readonly router = inject(Router);

    protected readonly href = computed(() => {
        // The router may reuse the existing link element during navigation.
        this.router.lastSuccessfulNavigation();
        const url = new URL(this.location.href);
        url.hash = this.fragment();
        return url.href;
    });
}

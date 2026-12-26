// Angular reads the source files as provided. Only the lazy download module receives this data,
// which updates alongside the registry component.
import button from '@ui/components/button/button.component.ts' with { loader: 'text' };
import defaults from '@ui/components/button/button.defaults.ts' with { loader: 'text' };
import inspection from '@ui/utils/inspection.ts' with { loader: 'text' };
import familyDefaults from '@ui/utils/family-defaults.ts' with { loader: 'text' };
import types from '@ui/components/button/button.types.ts' with { loader: 'text' };
import variants from '@ui/components/button/button.variants.ts' with { loader: 'text' };
import api from '@ui/components/button/public-api.ts' with { loader: 'text' };
import index from '@ui/components/button/index.ts' with { loader: 'text' };
import upstream from '@ui/components/button/LICENSE.upstream.md' with { loader: 'text' };
import cn from '@ui/utils/cn.ts' with { loader: 'text' };
import focus from '@ui/utils/focus.ts' with { loader: 'text' };
import foundation from '@ui/styles/foundation.css' with { loader: 'text' };
import geist from '../../../../assets/fonts/geist-latin.woff2' with { loader: 'binary' };
import cyrillic from '../../../../assets/fonts/geist-cyrillic.woff2' with { loader: 'binary' };
import mono from '../../../../assets/fonts/geist-mono-latin.woff2' with { loader: 'binary' };
import monoCyrillic from '../../../../assets/fonts/geist-mono-cyrillic.woff2' with {
    loader: 'binary',
};
import license from '../../../../../public/fonts/OFL.txt' with { loader: 'text' };

export const sources = {
    ui: {
        'components/button/button.component.ts': button,
        'components/button/button.defaults.ts': defaults,
        'utils/family-defaults.ts': familyDefaults,
        'utils/inspection.ts': inspection,
        'components/button/button.types.ts': types,
        'components/button/button.variants.ts': variants,
        'components/button/public-api.ts': api,
        'components/button/index.ts': index,
        'components/button/LICENSE.upstream.md': upstream,
        'utils/cn.ts': cn,
        'utils/focus.ts': focus,
        'styles/foundation.css': foundation,
    },
    fonts: {
        'geist-latin.woff2': geist,
        'geist-cyrillic.woff2': cyrillic,
        'geist-mono-latin.woff2': mono,
        'geist-mono-cyrillic.woff2': monoCyrillic,
    },
    license,
};

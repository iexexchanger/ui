import type {
    ThemeMode,
    UiThemeConfig,
} from './theme.types';
import { DEFAULT_UI_THEME_CONFIG } from './theme.config';

/**
 * Parses a supported theme mode.
 * @param value Raw string value.
 * @param enableSystem Whether system mode is available.
 * @returns A valid mode or null.
 */
export function parseThemeMode(
    value: string | null | undefined,
    enableSystem: boolean,
): ThemeMode | null {
    if (value === 'light' || value === 'dark') {
        return value;
    }

    if (value === 'system' && enableSystem) {
        return value;
    }

    return null;
}

/**
 * Finds one cookie by name.
 * @param cookieString Complete cookie string.
 * @param cookieName Name to look up.
 * @returns Cookie value or null.
 */
export function readCookieValue(cookieString: string, cookieName: string): string | null {
    const cookies = cookieString.split(';');

    for (const cookie of cookies) {
        const [rawName, ...rawValueParts] = cookie.split('=');
        const name = safeDecodeURIComponent((rawName ?? '').trim());

        if (name !== cookieName) {
            continue;
        }

        return safeDecodeURIComponent(rawValueParts.join('=').trim());
    }

    return null;
}

/**
 * Reads the selected theme from a cookie string.
 * @param cookieString Complete cookie string.
 * @param cookieName Name of the preference cookie.
 * @param enableSystem Whether system mode is available.
 * @returns A supported mode or null.
 */
export function readThemeModeFromCookie(
    cookieString: string,
    cookieName: string,
    enableSystem: boolean,
): ThemeMode | null {
    const rawValue = readCookieValue(cookieString, cookieName);

    return parseThemeMode(rawValue, enableSystem);
}

/**
 * Generates a script that applies the theme before hydration. Prefer a valid cookie over
 * server-rendered markup, then fall back to configuration. System mode follows the browser
 * preference.
 * @param config Optional theme overrides.
 * @returns JavaScript for an inline script.
 */
export function getThemeInitScript(config: Partial<UiThemeConfig> = {}): string {
    const mergedConfig: UiThemeConfig = {
        ...DEFAULT_UI_THEME_CONFIG,
        ...config,
    };

    return `(function(){try{
var cookieName=${JSON.stringify(mergedConfig.cookieName)};
var darkClass=${JSON.stringify(mergedConfig.darkClass)};
var defaultMode=${JSON.stringify(mergedConfig.defaultMode)};
var enableSystem=${JSON.stringify(mergedConfig.enableSystem)};
var dataAttribute=${JSON.stringify(mergedConfig.dataAttribute)};

function readCookie(name){
  var cookies=document.cookie?document.cookie.split(';'):[];
  for(var i=0;i<cookies.length;i++){
    var parts=cookies[i].split('=');
    var key=safeDecode((parts.shift()||'').trim());
    if(key===name){
      return safeDecode(parts.join('=').trim());
    }
  }
  return null;
}

function safeDecode(value){
  try{
    return decodeURIComponent(value);
  }catch(e){
    return value;
  }
}

function normalizeMode(value){
  if(value==='light'||value==='dark'){
    return value;
  }
  if(value==='system'&&enableSystem){
    return value;
  }
  return null;
}

var root=document.documentElement;
var mode=normalizeMode(readCookie(cookieName))||normalizeMode(root.dataset.themeMode)||normalizeMode(defaultMode)||'light';

var prefersDark=
  typeof window.matchMedia==='function' &&
  window.matchMedia('(prefers-color-scheme: dark)').matches;

var resolved=mode==='system'
  ? (prefersDark ? 'dark' : 'light')
  : mode;

root.classList.toggle(darkClass,resolved==='dark');
root.style.colorScheme=resolved;
root.dataset.themeMode=mode;
root.dataset.theme=resolved;

if(dataAttribute){
  root.setAttribute(dataAttribute,resolved);
}
	}catch(e){}})();`;
}

function safeDecodeURIComponent(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
}

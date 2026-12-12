import { firefox, type LaunchOptions } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import {
    existsSync,
    mkdtempSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { homedir, tmpdir } from 'node:os';

type FirefoxLaunchOptions = Pick<LaunchOptions, 'executablePath'>;
let preparedOptions: FirefoxLaunchOptions | undefined;

/** Escape quotes even when the launcher paths come from the filesystem or an API. */
function shellQuote(value: string): string {
    return `'${value.replaceAll("'", "'\\''")}'`;
}

/**
 * On macOS 27, Firefox uses its protected application data directory even with a separate
 * -profile. Bundled Firefox may exit before the first test with “Could not find profile folder.”
 * See https://github.com/microsoft/playwright/issues/42768
 *
 * Keep the Playwright executable and browser resources intact. Only a temporary application.ini
 * gets unique Name and Vendor values. Read-only links leave the browser cache, profiles, and
 * privacy permissions untouched.
 *
 * Firefox requires -app as its first argument. Playwright appends launchOptions.args after its
 * defaults. Shell exec preserves the PID, signals, and Juggler pipe descriptors without a second
 * process.
 *
 * Use the standard launcher on Linux, Windows, and macOS before 27. Set
 * IEX_UI_FIREFOX_APP_DATA_ISOLATION=0 to disable the workaround for diagnostics or 1 to force it
 * on any macOS version.
 */
export function isolatedFirefoxLaunchOptions(): FirefoxLaunchOptions {
    if (preparedOptions) {
        return preparedOptions;
    }
    if (process.platform !== 'darwin' || process.env['IEX_UI_FIREFOX_APP_DATA_ISOLATION'] === '0') {
        return {};
    }
    const version = execFileSync('/usr/bin/sw_vers', ['-productVersion'], { encoding: 'utf8' });
    const major = Number(version.trim().split('.')[0]);
    if (major < 27 && process.env['IEX_UI_FIREFOX_APP_DATA_ISOLATION'] !== '1') {
        return {};
    }

    const executable = firefox.executablePath();
    const resources = join(dirname(dirname(executable)), 'Resources');
    const iniSource = readFileSync(join(resources, 'application.ini'), 'utf8');
    if (!/^Vendor=/m.test(iniSource) || !/^Name=/m.test(iniSource)) {
        throw new Error('Unrecognized application.ini format for Playwright Firefox.');
    }
    const directory = mkdtempSync(join(tmpdir(), 'iex-ui-firefox-'));
    const browserDirectory = join(directory, 'browser');
    const applicationName = `IexUiVerification${basename(directory).replace(/[^A-Za-z0-9]/g, '')}`;
    const appDataDirectories = [
        join(homedir(), 'Library/Application Support', applicationName),
        join(homedir(), 'Library/Caches', applicationName),
    ];
    // The name must be unique to this run. If it already exists, leave the existing data untouched
    // and abort.
    if (appDataDirectories.some((path) => existsSync(path))) {
        rmSync(directory, { recursive: true, force: true });
        throw new Error('The temporary Firefox application data name is already in use.');
    }
    const cleanup = () => {
        // Playwright closes browsers before the runner exits. Remove only the directories and
        // temporary launcher created by this run.
        for (const path of appDataDirectories) {
            rmSync(path, { recursive: true, force: true });
        }
        rmSync(directory, { recursive: true, force: true });
    };
    // Register cleanup before setup so a failed symlink or write cannot leave a partial launcher
    // or new application data behind.
    process.once('exit', cleanup);
    try {
        mkdirSync(browserDirectory);
        for (const resource of readdirSync(join(resources, 'browser'))) {
            if (resource !== 'application.ini') {
                symlinkSync(join(resources, 'browser', resource), join(browserDirectory, resource));
            }
        }
        const ini = iniSource
            .replace(/^Vendor=.*$/m, 'Vendor=IexUiVerification')
            .replace(/^Name=.*$/m, `Name=${applicationName}`);
        const iniPath = join(browserDirectory, 'application.ini');
        writeFileSync(iniPath, ini, { mode: 0o600 });
        const launcher = join(directory, 'firefox');
        writeFileSync(
            launcher,
            `#!/bin/sh\nexec ${shellQuote(executable)} -app ${shellQuote(iniPath)} "$@"\n`,
            { mode: 0o700 },
        );
        preparedOptions = { executablePath: launcher };
        return preparedOptions;
    } catch (error) {
        process.off('exit', cleanup);
        cleanup();
        throw error;
    }
}

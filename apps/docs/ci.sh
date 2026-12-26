#!/usr/bin/env bash
set -euo pipefail

if [[ ${CF_PAGES:-} != 1 || ${CF_PAGES_BRANCH:-} != 1.x || ${CF_PAGES_COMMIT_SHA:-} != "$(git rev-parse HEAD)" ]]; then
    echo "Only a Cloudflare production build of the checked-out 1.x commit can publish." >&2
    exit 1
fi

# Keep the deployment token out of dependency installers, Angular and browser tests.
deploy_token=${UI_DOCS_DEPLOY_TOKEN:?Missing the production Worker token}
unset UI_DOCS_DEPLOY_TOKEN
tools=$(mktemp -d)
trap 'rm -rf "$tools"' EXIT

pnpm install --lockfile-only --ignore-scripts
pnpm install --frozen-lockfile
pnpm run i18n:check
pnpm run docs:check
pnpm run registry:check
pnpm run registry:validate
pnpm run changelog:check
pnpm run api:check

# Pages v3 uses an unprivileged Ubuntu image. Install the missing browser libraries
# in a temporary directory from signed Ubuntu repositories without modifying the host.
(
    cd "$tools"
    . /etc/os-release
    if [[ $VERSION_CODENAME != jammy || $(dpkg --print-architecture) != amd64 ]]; then
        echo "Recheck the browser packages for the new Pages build image." >&2
        exit 1
    fi
    mkdir -p lists/partial archives/partial
    # The image's global apt hooks try to clean a root-owned package cache.
    echo 'Dir::Etc::Parts "-";' > apt.conf
    export APT_CONFIG="$tools/apt.conf"
    for suite in jammy jammy-updates jammy-security; do
        echo "deb https://archive.ubuntu.com/ubuntu $suite main universe"
    done > ubuntu.list
    apt=(apt-get -o Dir::Etc::sourcelist="$tools/ubuntu.list" -o Dir::Etc::sourceparts=-
        -o Dir::State::lists="$tools/lists" -o Dir::Cache::archives="$tools/archives"
        -o Dir::Cache::pkgcache= -o Dir::Cache::srcpkgcache= -o Acquire::Languages=none
        -o Debug::NoLocking=1)
    "${apt[@]}" update --error-on=any
    "${apt[@]}" --download-only --no-install-recommends -y install \
        libx11-xcb1 libgtk-4-1 libxslt1.1 libevent-2.1-7 libopus0 libgstreamer-plugins-base1.0-0 \
        libgstreamer-gl1.0-0 libgstreamer-plugins-bad1.0-0 libflite1 libavif13 libmanette-0.2-0 \
        libenchant-2-2 libsecret-1-0 libhyphen0 libgles2 libx264-163 \
        libgl1-mesa-dri libegl-mesa0 libegl1
    for package in archives/*.deb; do
        dpkg-deb -x "$package" root
    done
)
(
    libraries="$tools/root/usr/lib/x86_64-linux-gnu"
    export PLAYWRIGHT_BROWSERS_PATH="$tools/browsers"
    export LD_LIBRARY_PATH="$libraries:$tools/root/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
    # Playwright checks the host ldconfig cache for dynamically loaded codecs. It cannot
    # see these private libraries. Resolve the codec here and exercise all three browsers.
    test -r "$libraries/libx264.so.163"
    pnpm exec playwright install chromium firefox
    PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 pnpm exec playwright install webkit

    # WebKit's headless launcher replaces LD_LIBRARY_PATH with its own two directories.
    # Add only missing libraries to this build's disposable browser installation.
    webkit=$(dirname "$(node -p "require('@playwright/test').webkit.executablePath()")")/minibrowser-wpe
    for library in "$libraries"/*.so.* "$tools"/root/lib/x86_64-linux-gnu/*.so.*; do
        if [[ -f $library && ! -e "$webkit/sys/lib/${library##*/}" ]]; then
            ln -s "$library" "$webkit/sys/lib/"
        fi
    done
    LD_LIBRARY_PATH="$webkit/lib:$webkit/sys/lib" ldd "$webkit/bin/MiniBrowser" > "$tools/webkit-deps"
    if grep 'not found' "$tools/webkit-deps"; then
        exit 1
    fi
    # WebKit creates an EGL display on the first page even in headless mode. Point
    # the loader at Mesa's vendor manifest and CPU renderer in the unpacked image.
    export LIBGL_DRIVERS_PATH="$libraries/dri"
    export __EGL_VENDOR_LIBRARY_DIRS="$tools/root/usr/share/glvnd/egl_vendor.d"
    export LIBGL_ALWAYS_SOFTWARE=1 EGL_PLATFORM=surfaceless
    PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 pnpm run docs:verify
)
pnpm run docs:cloudflare

npm install --prefix "$tools" --no-audit --no-fund --ignore-scripts cf@1.1.0
PATH="$tools/node_modules/.bin:$PATH" CLOUDFLARE_API_TOKEN="$deploy_token" node apps/docs/publish.mjs

# Pages runs the build. Only the Worker should serve the site.
mkdir dist/ci-status
printf 'Not found\n' > dist/ci-status/404.html

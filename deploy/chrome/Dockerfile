# Google Chrome stabil + Xvfb untuk spike Nano (P1) dan `pnpm e2e:nano`. Tiada Playwright: skrip bercakap CDP terus
# supaya Chrome berjalan tanpa bendera automasi (bendera itu mematikan rangkaian latar yang memuat turun model).
FROM node:24-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl xvfb xauth fonts-noto-core fonts-noto-cjk \
 && curl -fsSL -o /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb \
 && apt-get install -y --no-install-recommends /tmp/chrome.deb \
 && rm -rf /tmp/chrome.deb /var/lib/apt/lists/* \
 && mkdir -p /profil /keluar && chown node:node /profil /keluar
USER node
WORKDIR /kerja
ENV DISPLAY=:99
CMD ["google-chrome", "--version"]

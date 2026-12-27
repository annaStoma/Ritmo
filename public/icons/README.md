# Иконки Ritmo

- `favicon.ico`, `favicon.svg`: значок вкладки. SVG сам меняет цвет в тёмной теме.
- `apple-touch-icon.png`: ярлык на iPhone и iPad.
- `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`: ярлык на Android и компьютере, описаны в `manifest.webmanifest`.
- `logo.svg`: логотип. В шапке он нарисован компонентом `src/components/Logo.tsx` и берёт цвет текста.

Подключены в `index.html` и `public/privacy.html`. Адреса `start_url` и `scope` в манифесте ведут на папку выше, к самому приложению.

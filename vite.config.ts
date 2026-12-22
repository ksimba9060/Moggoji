import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// GitHub Pages 주소: https://<아이디>.github.io/<저장소이름>/
// 배포 워크플로가 BASE_PATH=/<저장소이름>/ 을 넘겨 주므로, 저장소 이름을 바꿔도 자동으로 맞춰집니다.
/**
 * 안전장치: 프론트엔드 빌드에 secret / service_role 키가 들어가면 빌드를 멈춥니다.
 * (빌드 결과는 누구나 볼 수 있는 웹사이트에 그대로 올라가기 때문)
 */
function assertPublicKey(key: string | undefined) {
  if (!key) return
  let isSecret = key.startsWith('sb_secret_')
  const parts = key.split('.')
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
      if (payload.role === 'service_role') isSecret = true
    } catch {
      /* JWT 형식이 아니면 무시 */
    }
  }
  if (isSecret) {
    throw new Error(
      '\n[보안] VITE_SUPABASE_ANON_KEY 에 secret(service_role) 키가 들어 있습니다.\n' +
        'anon 또는 publishable(sb_publishable_…) 키로 바꿔 주세요. secret 키는 Supabase에서 재발급(rotate)하는 것을 권장합니다.\n',
    )
  }
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env }
  assertPublicKey(env.VITE_SUPABASE_ANON_KEY)

  const base = process.env.BASE_PATH ?? '/Moggoji/'

  return {
    base,
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    build: { chunkSizeWarningLimit: 800 },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'logo/mokkoji-logo.svg', 'icons/apple-touch-icon.png'],
        manifest: {
          id: base,
          name: '모꼬지 목장',
          short_name: '모꼬지',
          description: '모꼬지 목장 기도제목·일정·사진첩·사랑방',
          lang: 'ko',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#FFF6E6',
          theme_color: '#FFF6E6',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // 푸시 알림 처리 (public/push-sw.js)
          importScripts: ['push-sw.js'],
          // 글꼴은 한글 조각 파일이 수백 개라 미리 받지 않고, 쓰일 때 캐시합니다(아래 runtimeCaching).
          globPatterns: ['**/*.{js,css,html,svg,png}'],
          runtimeCaching: [
            {
              urlPattern: ({ request }) => request.destination === 'font',
              handler: 'CacheFirst',
              options: {
                cacheName: 'fonts',
                expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 365 },
              },
            },
          ],
          // Supabase(다른 도메인) 요청은 서비스 워커가 캐시하지 않습니다.
          cleanupOutdatedCaches: true,
        },
        devOptions: { enabled: false },
      }),
    ],
  }
})

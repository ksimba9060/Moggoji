let webpSupported: boolean | null = null

/** 이 브라우저가 WebP로 저장할 수 있는지 (일부 iPhone Safari는 안 됨 → JPEG) */
function canEncodeWebp() {
  if (webpSupported === null) {
    const c = document.createElement('canvas')
    c.width = c.height = 1
    webpSupported = c.toDataURL('image/webp').startsWith('data:image/webp')
  }
  return webpSupported
}

export type Compressed = { main: Blob; thumb: Blob; ext: 'webp' | 'jpg'; type: 'image/webp' | 'image/jpeg' }

/**
 * 업로드 전에 브라우저에서 줄입니다 (무료 저장 공간 1GB 지키기).
 *  - 본 이미지: 긴 변 1600px, 약 0.35MB 이하
 *  - 썸네일: 긴 변 400px, 약 40KB 이하 (사진첩 그리드용)
 */
export async function compressPhoto(file: File): Promise<Compressed> {
  // 압축 라이브러리는 사진을 올릴 때만 불러옵니다 (첫 화면을 가볍게)
  const { default: imageCompression } = await import('browser-image-compression')
  const webp = canEncodeWebp()
  const type = webp ? 'image/webp' : 'image/jpeg'
  // 웹 워커는 외부 CDN에서 스크립트를 받아오므로 쓰지 않습니다.
  const common = { fileType: type, useWebWorker: false, initialQuality: 0.82 } as const
  const main = await imageCompression(file, { ...common, maxWidthOrHeight: 1600, maxSizeMB: 0.35 })
  const thumb = await imageCompression(main, { ...common, maxWidthOrHeight: 400, maxSizeMB: 0.04 })
  return { main, thumb, ext: webp ? 'webp' : 'jpg', type }
}

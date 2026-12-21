// 디자인 캔버스 '로고 원본(배경 없음)' 아트보드의 SVG (public/logo/mokkoji-logo.svg)
const logoSrc = `${import.meta.env.BASE_URL}logo/mokkoji-logo.svg`

export function Logo({ className = 'h-10' }: { className?: string }) {
  return <img src={logoSrc} alt="모꼬지 목장" className={`w-auto select-none ${className}`} draggable={false} />
}

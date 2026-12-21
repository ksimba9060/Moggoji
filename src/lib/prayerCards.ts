// 주일 기도제목 전체를 1080×1350 이미지 카드 여러 장으로 그립니다 (인스타·카톡 세로 비율).
// 글이 길면 자동으로 다음 장으로 넘깁니다. 캔버스에 직접 그려서 글꼴·로고가 그대로 나옵니다.
import { weekLabel } from './week'

export type CardEntry = { name: string; content: string }

const W = 1080
const H = 1350
const P = 72 // 바깥 여백
const PANEL_TOP = 270
const PANEL_BOTTOM = H - 110
const PAD = 52 // 흰 카드 안 여백
const NAME_H = 56
const NAME_GAP = 10
const LINE_H = 52
const ENTRY_GAP = 44
const CONTENT_W = W - P * 2 - PAD * 2

const NAVY = '#22305A'
const CREAM = '#FFF6E6'
const MUSTARD = '#F4B942'
const NAME_FONT = '40px "Jua"'
const TEXT_FONT = '500 34px "Pretendard Variable"'
const TITLE_FONT = '60px "Jua"'
const SMALL_FONT = '30px "Jua"'

type Laid = { name: string; lines: string[]; height: number }

/** 한 문단을 너비에 맞게 줄바꿈 (띄어쓰기 단위, 너무 긴 낱말은 글자 단위) */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = []
  for (const para of text.replace(/\r/g, '').split('\n')) {
    if (para.trim() === '') {
      out.push('')
      continue
    }
    let line = ''
    for (const word of para.split(/(\s+)/)) {
      if (word === '') continue
      const next = line + word
      if (ctx.measureText(next).width <= maxW) {
        line = next
        continue
      }
      if (line.trim()) out.push(line.trimEnd())
      line = word.trimStart()
      // 한 낱말이 한 줄보다 길면 글자 단위로 자르기
      while (ctx.measureText(line).width > maxW) {
        let cut = line.length - 1
        while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxW) cut--
        out.push(line.slice(0, cut))
        line = line.slice(cut)
      }
    }
    if (line.trim()) out.push(line.trimEnd())
  }
  while (out.length && out[out.length - 1] === '') out.pop()
  return out
}

function clampLines(ctx: CanvasRenderingContext2D, lines: string[], max: number) {
  if (lines.length <= max) return lines
  const kept = lines.slice(0, max)
  let last = kept[max - 1]
  while (last.length > 0 && ctx.measureText(last + '…').width > CONTENT_W) last = last.slice(0, -1)
  kept[max - 1] = last + '…'
  return kept
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

/** 카드 PNG들을 만듭니다 */
export async function renderPrayerCards(week: string, entries: CardEntry[]): Promise<Blob[]> {
  const allText = entries.map((e) => e.name + e.content).join('') + weekLabel(week) + '기도제목모꼬지목장0123456789/'
  // 쓰이는 글자의 글꼴 조각을 먼저 받아 둡니다 (안 그러면 기본 글꼴로 그려짐)
  await Promise.all([
    document.fonts.load(NAME_FONT, allText),
    document.fonts.load(TEXT_FONT, allText),
    document.fonts.load(TITLE_FONT, allText),
  ])
  await document.fonts.ready
  const logo = await loadImage(`${import.meta.env.BASE_URL}logo/mokkoji-logo.svg`).catch(() => null)

  // 1) 줄바꿈과 높이 계산
  const measure = document.createElement('canvas').getContext('2d')!
  measure.font = TEXT_FONT
  const avail = PANEL_BOTTOM - PANEL_TOP - PAD * 2
  const maxLines = Math.floor((avail - NAME_H - NAME_GAP) / LINE_H)
  const laid: Laid[] = entries.map((e) => {
    const lines = clampLines(measure, wrap(measure, e.content.trim(), CONTENT_W), maxLines)
    return { name: e.name, lines, height: NAME_H + NAME_GAP + lines.length * LINE_H }
  })

  // 2) 장 나누기
  const pages: Laid[][] = []
  let cur: Laid[] = []
  let used = 0
  for (const item of laid) {
    const need = (cur.length ? ENTRY_GAP : 0) + item.height
    if (cur.length && used + need > avail) {
      pages.push(cur)
      cur = []
      used = 0
    }
    used += (cur.length ? ENTRY_GAP : 0) + item.height
    cur.push(item)
  }
  if (cur.length) pages.push(cur)

  // 3) 그리기
  const title = `${weekLabel(week).replace(/^\d{4}년 /, '')} 기도제목`
  const blobs: Blob[] = []
  for (const [i, page] of pages.entries()) {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = CREAM
    ctx.fillRect(0, 0, W, H)

    // 로고 (왼쪽 위)
    if (logo) {
      const lh = 96
      const lw = (lh * 830) / 380
      ctx.drawImage(logo, P - 8, 48, lw, lh)
    }
    // 쪽 번호
    if (pages.length > 1) {
      ctx.font = SMALL_FONT
      ctx.fillStyle = 'rgba(34,48,90,0.45)'
      ctx.textAlign = 'right'
      ctx.fillText(`${i + 1} / ${pages.length}`, W - P, 112)
      ctx.textAlign = 'left'
    }
    // 제목
    ctx.font = TITLE_FONT
    ctx.fillStyle = NAVY
    ctx.fillText(title, P, 222)

    // 흰 카드
    ctx.save()
    ctx.shadowColor = 'rgba(34,48,90,0.06)'
    ctx.shadowBlur = 24
    ctx.shadowOffsetY = 6
    ctx.fillStyle = '#FFFFFF'
    roundRect(ctx, P, PANEL_TOP, W - P * 2, PANEL_BOTTOM - PANEL_TOP, 44)
    ctx.fill()
    ctx.restore()

    let y = PANEL_TOP + PAD
    for (const [j, item] of page.entries()) {
      if (j > 0) {
        y += ENTRY_GAP / 2
        ctx.fillStyle = 'rgba(34,48,90,0.07)'
        ctx.fillRect(P + PAD, y - 1, CONTENT_W, 2)
        y += ENTRY_GAP / 2
      }
      // 이름
      ctx.fillStyle = MUSTARD
      ctx.beginPath()
      ctx.arc(P + PAD + 8, y + 26, 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.font = NAME_FONT
      ctx.fillStyle = NAVY
      ctx.fillText(item.name, P + PAD + 28, y + 40)
      y += NAME_H + NAME_GAP
      // 내용
      ctx.font = TEXT_FONT
      ctx.fillStyle = 'rgba(34,48,90,0.88)'
      for (const line of item.lines) {
        ctx.fillText(line, P + PAD, y + 38)
        y += LINE_H
      }
    }

    // 아래 문구
    ctx.font = SMALL_FONT
    ctx.fillStyle = 'rgba(34,48,90,0.4)'
    ctx.textAlign = 'center'
    ctx.fillText('모꼬지 목장', W / 2, H - 50)
    ctx.textAlign = 'left'

    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('이미지를 만들지 못했어요.'))), 'image/png'),
    )
    blobs.push(blob)
  }
  return blobs
}

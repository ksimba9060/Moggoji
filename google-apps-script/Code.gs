/**
 * 모꼬지 목장 앱 → 구글 문서(온라인 목장 보고서) 업로드 — 버전 6
 *
 * 앱의 '온라인 목장 보고서' 화면에서 [업로드]를 누르면 그 주일 보고서가 여기로 와서 문서에 쓰입니다.
 *  - 'YYYY년 M월' 아래 'N주차 (M/D)' 탭에서 그 주를 찾습니다. 날짜·목자 칸은 문서에 있는 그대로 둡니다.
 *  - 사랑장마다 표를 찾아, 앱의 사랑방 명단 순서대로 위에서부터 이름(기수)·출석·불참 사유·기도제목을 씁니다.
 *    목자는 문태웅 사랑장 표의 맨 아래 줄. 남는 줄은 비우고, 모자라면 줄을 늘립니다.
 *  - 내용 칸은 앱에 적었을 때만 씁니다. 성경 칸과 피드백은 건드리지 않습니다.
 *
 * 비밀값은 코드에 없습니다. [프로젝트 설정 → 스크립트 속성]에 넣습니다.
 *   DOC_ID      : 구글 문서 주소의 /d/ 와 /edit 사이 글자
 *   SYNC_KEY    : 앱에서 복사한 연결 키
 *   WEBAPP_URL  : (선택) 웹 앱 배포 때 나온 …/exec 주소. setup이 주소를 못 찾을 때만
 *
 * 처음 한 번: [배포 → 새 배포 → 웹 앱] 한 뒤, 위 메뉴에서 setup 을 골라 ▶ 실행
 */

const VERSION = '6'
const SYNC_URL = 'https://vqoecnkdwdgcichhbnrs.supabase.co/functions/v1/docs-sync'
const TITLE_RE = /나눔지\s*-\s*(.+?)\s*사랑장/

/* ── 실행 ─────────────────────────────────────────────── */

/** 처음 한 번 (웹 앱으로 배포한 뒤): 이 웹 앱 주소를 앱 서버에 등록 */
function setup() {
  const p = PropertiesService.getScriptProperties()
  if (!p.getProperty('DOC_ID') || !p.getProperty('SYNC_KEY')) {
    throw new Error('스크립트 속성에 DOC_ID 와 SYNC_KEY 를 먼저 넣어 주세요.')
  }
  // 문서를 열 수 있는지 먼저 확인 (권한 허용 창도 여기서 뜸)
  DocumentApp.openById(docId_())
  const url = (p.getProperty('WEBAPP_URL') || ScriptApp.getService().getUrl() || '').trim()
  if (!/\/exec$/.test(url)) {
    throw new Error("웹 앱 주소를 찾지 못했어요. [배포 → 새 배포 → 웹 앱]을 먼저 하고, 나온 …/exec 주소를 스크립트 속성 WEBAPP_URL 에 넣은 뒤 다시 실행해 주세요.")
  }
  call_({ action: 'register', url })
  Logger.log('연결됐어요: ' + url)
}

/** 앱 서버가 [업로드] 때 부름: { key, weeks: [보고서] } */
function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}')
    if (!req.key || req.key !== PropertiesService.getScriptProperties().getProperty('SYNC_KEY')) {
      return out_({ ok: false, version: VERSION, error: '연결 키가 맞지 않아요.' })
    }
    const lock = LockService.getScriptLock()
    lock.waitLock(30000)
    try {
      ;(req.weeks || []).forEach(writeWeek_)
    } finally {
      lock.releaseLock()
    }
    return out_({ ok: true, version: VERSION })
  } catch (err) {
    return out_({ ok: false, version: VERSION, error: '[스크립트 버전 ' + VERSION + '] ' + String((err && err.message) || err) })
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}

/** 손으로 한 주를 다시 쓰고 싶을 때: 아래 날짜를 바꿔서 실행 */
function rewriteOneWeek() {
  const week = '2027-01-03' // ← 다시 쓸 주일 날짜
  const res = call_({ action: 'week', week })
  ;(res.weeks || []).forEach(writeWeek_)
}

/* ── 서버 ─────────────────────────────────────────────── */

function call_(body) {
  const key = PropertiesService.getScriptProperties().getProperty('SYNC_KEY')
  const r = UrlFetchApp.fetch(SYNC_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-sync-key': key || '' },
    payload: JSON.stringify(body),
    muteHttpExceptions: true,
  })
  const code = r.getResponseCode()
  let data = {}
  try {
    data = JSON.parse(r.getContentText() || '{}')
  } catch (_) {
    /* 본문 없음 */
  }
  if (code !== 200) throw new Error('앱 서버 응답 ' + code + ': ' + (data.error || ''))
  return data
}

function docId_() {
  const id = PropertiesService.getScriptProperties().getProperty('DOC_ID')
  if (!id) throw new Error('스크립트 속성에 DOC_ID 가 없어요.')
  return id
}

/* ── 탭 ───────────────────────────────────────────────── */

function allTabs_(doc) {
  const out = []
  const walk = (tab, parent) => {
    out.push({ tab, parent })
    tab.getChildTabs().forEach((c) => walk(c, tab))
  }
  doc.getTabs().forEach((t) => walk(t, null))
  return out
}

/* ── 한 주 쓰기 ──────────────────────────────────────── */

/** 'YYYY년 M월' 아래, 제목에 '(M/D)'가 들어간 주차 탭 */
function findWeekTab_(doc, y, m, d) {
  const month = norm_(y + '년 ' + m + '월')
  const mark = '(' + m + '/' + d + ')'
  const hit = allTabs_(doc).find(
    (x) => x.parent && norm_(x.parent.getTitle()) === month && norm_(x.tab.getTitle()).indexOf(mark) >= 0,
  )
  if (!hit) throw new Error("문서에 '" + y + '년 ' + m + "월' 아래 '" + mark + "' 주차 탭이 없어요.")
  return hit.tab
}

function writeWeek_(w) {
  if (!w || !w.groups || !w.groups.length) return
  const [y, m, d] = String(w.week).split('-').map(Number)
  const doc = DocumentApp.openById(docId_())
  const body = findWeekTab_(doc, y, m, d).asDocumentTab().getBody()
  for (const g of w.groups) {
    const block = blocks_(body).find((b) => nameOnly_(b.leader) === nameOnly_(g.leader)) || copyBlock_(body, g.leader)
    fillBlock_(block, w, g)
  }
  doc.saveAndClose()
}

/** 그 주 탭에 이 사랑장 표가 없으면(사랑방이 늘었을 때) 같은 탭의 첫 표를 복사해서 비우고 제목을 바꿈 */
function copyBlock_(body, leader) {
  const first = blocks_(body)[0]
  if (!first) throw new Error('이 주차 탭에 사랑장 표가 하나도 없어요.')
  for (const t of first.tables) body.appendTable(t.copy())
  const all = blocks_(body)
  const block = all[all.length - 1]
  block.elements.forEach((el) => {
    if (TITLE_RE.test(textOf_(el))) el.replaceText('나눔지\\s*-\\s*.+?\\s*사랑장', '나눔지 - ' + leader + ' 사랑장')
  })
  setCell_(labelCell_(block, '내용'), '')
  const mt = memberTable_(block)
  for (let r = mt.header + 1; r < mt.end; r++) {
    clearMemberRow_(mt.table.getRow(r), mt.col)
    const bible = mt.col.bible >= 0 ? mt.table.getRow(r).getCell(mt.col.bible) : null
    setCell_(bible, '')
  }
  return block
}

/** 목원 줄 비우기 (성경 칸은 그대로) */
function clearMemberRow_(row, col) {
  const at = (c) => (c >= 0 && c < row.getNumCells() ? row.getCell(c) : null)
  setCell_(at(col.name), '')
  setCell_(at(col.att), '/')
  setCell_(at(col.reason), '')
  setCell_(at(col.prayer), '')
}

function textOf_(el) {
  const t = el.getType()
  if (t === DocumentApp.ElementType.PARAGRAPH) return el.asParagraph().getText()
  if (t === DocumentApp.ElementType.TABLE) return el.asTable().getText()
  if (t === DocumentApp.ElementType.LIST_ITEM) return el.asListItem().getText()
  return ''
}

function blocks_(body) {
  const out = []
  let cur = null
  for (let i = 0; i < body.getNumChildren(); i++) {
    const el = body.getChild(i)
    const m = textOf_(el).match(TITLE_RE)
    if (m) {
      cur = { leader: m[1].trim(), elements: [], tables: [] }
      out.push(cur)
    }
    if (!cur) continue
    cur.elements.push(el)
    if (el.getType() === DocumentApp.ElementType.TABLE) cur.tables.push(el.asTable())
  }
  return out
}

const norm_ = (s) => String(s || '').replace(/\s+/g, '')
const nameOnly_ = (s) => norm_(String(s || '').replace(/\(.*?\)/g, ''))


/* ── 칸 채우기 ─────────────────────────────────────────── */

/** '목자' / '날짜' / '내용' 같은 이름 칸 바로 오른쪽 칸 */
function labelCell_(block, label) {
  for (const table of block.tables) {
    for (let r = 0; r < table.getNumRows(); r++) {
      const row = table.getRow(r)
      for (let c = 0; c < row.getNumCells() - 1; c++) {
        if (norm_(row.getCell(c).getText()) === label) return row.getCell(c + 1)
      }
    }
  }
  return null
}


/** 칸 글씨만 바꾸고 모양(정렬·글꼴)은 첫 문단 것을 그대로.
 *  빈 글자를 setText 하면 구글이 '빈 텍스트 요소는 삽입할 수 없습니다' 오류를 내서, 지울 때는 deleteText 로 지움 */
function setCell_(cell, text) {
  if (!cell) return
  text = String(text == null ? '' : text)
  while (cell.getNumChildren() > 1) cell.removeChild(cell.getChild(cell.getNumChildren() - 1))
  const first = cell.getChild(0)
  const type = first.getType()
  const para =
    type === DocumentApp.ElementType.PARAGRAPH ? first.asParagraph()
    : type === DocumentApp.ElementType.LIST_ITEM ? first.asListItem()
    : null
  if (!para) {
    if (text) cell.setText(text)
    return
  }
  const t = para.editAsText()
  const cur = t.getText()
  if (cur === text) return
  if (text === '') {
    if (cur.length) t.deleteText(0, cur.length - 1)
    return
  }
  para.setText(text)
}

/** 칸의 문단 모양(정렬·줄 간격·위아래 여백·글자 크기)을 기준 칸과 같게 */
function matchStyle_(cell, refCell) {
  if (!cell || !refCell) return
  const first = (c) => {
    const el = c.getNumChildren() ? c.getChild(0) : null
    if (!el) return null
    if (el.getType() === DocumentApp.ElementType.PARAGRAPH) return el.asParagraph()
    if (el.getType() === DocumentApp.ElementType.LIST_ITEM) return el.asListItem()
    return null
  }
  const p = first(cell)
  const r = first(refCell)
  if (!p || !r) return
  try {
    if (r.getAlignment() != null) p.setAlignment(r.getAlignment())
    if (r.getLineSpacing() != null) p.setLineSpacing(r.getLineSpacing())
    if (r.getSpacingBefore() != null) p.setSpacingBefore(r.getSpacingBefore())
    if (r.getSpacingAfter() != null) p.setSpacingAfter(r.getSpacingAfter())
    const t = p.editAsText()
    const rt = r.editAsText()
    const size = rt.getText().length ? rt.getFontSize(0) : rt.getFontSize()
    if (t.getText().length && size) t.setFontSize(size)
  } catch (_) {
    /* 모양 맞추기는 실패해도 글자는 이미 들어감 */
  }
}

function prayerText_(s) {
  return String(s || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (/^[-•·]/.test(l) ? l : '- ' + l))
    .join('\n')
}

/** 이름(기수) 칸이 있는 줄과 칸 위치 */
function memberTable_(block) {
  for (const table of block.tables) {
    for (let r = 0; r < table.getNumRows(); r++) {
      const row = table.getRow(r)
      const col = { name: -1, att: -1, reason: -1, bible: -1, prayer: -1 }
      for (let c = 0; c < row.getNumCells(); c++) {
        const t = norm_(row.getCell(c).getText())
        if (col.name < 0 && t.indexOf('이름') === 0) col.name = c
        else if (col.att < 0 && t.indexOf('출석') >= 0) col.att = c
        else if (col.reason < 0 && t.indexOf('불참') >= 0) col.reason = c
        else if (col.bible < 0 && t.indexOf('성경') >= 0) col.bible = c
        else if (col.prayer < 0 && t.indexOf('기도') >= 0) col.prayer = c
      }
      if (col.name >= 0 && col.att >= 0) {
        let end = table.getNumRows()
        for (let k = r + 1; k < table.getNumRows(); k++) {
          if (table.getRow(k).getText().indexOf('피드백') >= 0) {
            end = k
            break
          }
        }
        return { table, header: r, end, col }
      }
    }
  }
  throw new Error("표에서 '이름(기수)'·'출석' 칸을 찾지 못했어요.")
}

function fillBlock_(block, w, g) {
  if (w.content) setCell_(labelCell_(block, '내용'), w.content)

  const mt = memberTable_(block)
  const at = (row, c) => (c >= 0 && c < row.getNumCells() ? row.getCell(c) : null)
  const ref = mt.table.getRow(mt.header + 1) // 줄 모양 기준: 첫 목원 줄
  const write = (row, m) => {
    const put = (c, text) => {
      const cell = at(row, c)
      setCell_(cell, text)
      if (row !== ref) matchStyle_(cell, at(ref, c))
    }
    put(mt.col.name, m.label)
    put(mt.col.att, m.att)
    if (mt.col.reason >= 0) put(mt.col.reason, m.reason)
    if (mt.col.prayer >= 0) put(mt.col.prayer, prayerText_(m.prayer))
  }

  const normal = g.members.filter((m) => !m.last)
  const bottom = g.members.filter((m) => m.last) // 목자: 맨 아래 줄
  // 줄이 모자라면 마지막 목원 줄을 복사해서 늘림
  while (mt.end - (mt.header + 1) < normal.length + bottom.length) {
    const row = mt.table.insertTableRow(mt.end, mt.table.getRow(mt.end - 1).copy())
    clearMemberRow_(row, mt.col)
    mt.end++
  }
  const first = mt.header + 1
  const bottomStart = mt.end - bottom.length
  for (let r = first; r < mt.end; r++) {
    const row = mt.table.getRow(r)
    const i = r - first
    if (i < normal.length) write(row, normal[i])
    else if (r >= bottomStart) write(row, bottom[r - bottomStart])
    else clearMemberRow_(row, mt.col)
  }
}

/**
 * 모꼬지 목장 앱 → 구글 문서(온라인 목장 보고서) 업로드 — 버전 5
 *
 * 앱의 '온라인 목장 보고서' 화면에서 [업로드]를 누르면 그 주일 보고서가 여기로 와서 문서에 쓰입니다.
 *  - 'YYYY년 목장나눔지' > 'YYYY년 M월' > 'N주차 (M/D)' 탭에서 그 주를 찾습니다(없으면 만듭니다).
 *  - 그 주 탭에 사랑장 표가 없으면 다른 표를 복사해서 비운 뒤 씁니다.
 *  - 이름(기수)·출석(예배/모임 O/X)·불참 사유·기도제목, 목자·날짜·내용을 채웁니다.
 *  - 앱에 없는 칸(성경 등)과 앱에 없는 사람의 줄은 건드리지 않습니다.
 *
 * 비밀값은 코드에 없습니다. [프로젝트 설정 → 스크립트 속성]에 넣습니다.
 *   DOC_ID      : 구글 문서 주소의 /d/ 와 /edit 사이 글자
 *   SYNC_KEY    : 앱에서 복사한 연결 키
 *   WEBAPP_URL  : (선택) 웹 앱 배포 때 나온 …/exec 주소. setup이 주소를 못 찾을 때만
 *
 * 처음 한 번: [배포 → 새 배포 → 웹 앱] 한 뒤, 위 메뉴에서 setup 을 골라 ▶ 실행
 */

const VERSION = '5'
const SYNC_URL = 'https://vqoecnkdwdgcichhbnrs.supabase.co/functions/v1/docs-sync'
const TEMPLATE_TABS = ['기본 사랑방', '기본 양식'] // 사랑장 표가 모자랄 때 복사해 올 탭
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

/** parentId: null = 맨 위 탭, undefined = 어디든 */
function findTab_(doc, title, parentId) {
  return allTabs_(doc).find(
    (x) =>
      x.tab.getTitle().trim() === title &&
      (parentId === undefined || (x.parent ? x.parent.getId() : null) === parentId),
  )
}

/** 탭이 없으면 만들고 탭 ID를 돌려줌 */
function ensureTab_(title, parentId) {
  let doc = DocumentApp.openById(docId_())
  let found = findTab_(doc, title, parentId)
  if (found) return found.tab.getId()
  doc.saveAndClose()

  const props = { title }
  if (parentId) props.parentTabId = parentId
  const resp = Docs.Documents.batchUpdate({ requests: [{ addDocumentTab: { tabProperties: props } }] }, docId_())
  const reply = resp && resp.replies && resp.replies[0] && resp.replies[0].addDocumentTab
  if (reply && reply.tabProperties && reply.tabProperties.tabId) return reply.tabProperties.tabId

  doc = DocumentApp.openById(docId_())
  found = findTab_(doc, title, parentId)
  if (!found) throw new Error('탭을 만들지 못했어요: ' + title)
  return found.tab.getId()
}

/* ── 한 주 쓰기 ────────────────────────────────────────
 * 문서 구조: 'YYYY년 목장나눔지' > 'YYYY년 M월' > 'N주차 (M/D)'
 * 주차 탭 안에 사랑장마다 표 하나('… 나눔지 - ○○○ 사랑장')
 */

function weekParts_(w) {
  const [y, m, d] = String(w.week).split('-').map(Number)
  return { y, m, d, n: Math.floor((d - 1) / 7) + 1 }
}

/** 월 탭 아래에서 제목에 '(M/D)'가 들어간 주차 탭을 찾고, 없으면 'N주차 (M/D)'로 만듦 */
function ensureWeekTab_(monthId, m, d, n) {
  const doc = DocumentApp.openById(docId_())
  const mark = '(' + m + '/' + d + ')'
  const found = allTabs_(doc).find(
    (x) => x.parent && x.parent.getId() === monthId && norm_(x.tab.getTitle()).indexOf(mark) >= 0,
  )
  if (found) return found.tab.getId()
  return ensureTab_(n + '주차 ' + mark, monthId)
}

function writeWeek_(w) {
  if (!w || !w.groups || !w.groups.length) return
  const { y, m, d, n } = weekParts_(w)
  const yearId = ensureTab_(y + '년 목장나눔지', null)
  const monthId = ensureTab_(y + '년 ' + m + '월', yearId)
  const weekId = ensureWeekTab_(monthId, m, d, n)

  const doc = DocumentApp.openById(docId_())
  const body = doc.getTab(weekId).asDocumentTab().getBody()
  const dateLabel = m + '/' + d
  for (const g of w.groups) {
    const all = blocks_(body)
    const block =
      all.find((b) => nameOnly_(b.leader) === nameOnly_(g.leader)) ||
      all.find((b) => nameOnly_(b.leader) === '') ||
      appendCopy_(doc, body)
    fillBlock_(block, w, g, dateLabel)
  }
  doc.saveAndClose()
}

/** 사랑장 표가 모자라면: '기본 사랑방' 탭의 표 → 없으면 아무 주차 탭의 표를 복사해서 비움 */
function appendCopy_(doc, body) {
  let source = null
  for (const name of TEMPLATE_TABS) {
    const tpl = findTab_(doc, name, undefined)
    if (tpl) source = blocks_(tpl.tab.asDocumentTab().getBody())[0]
    if (source) break
  }
  if (!source) source = blocks_(body)[0]
  if (!source) {
    for (const x of allTabs_(doc)) {
      const b = blocks_(x.tab.asDocumentTab().getBody())[0]
      if (b) {
        source = b
        break
      }
    }
  }
  if (!source) throw new Error("복사할 사랑장 표('… 나눔지 - ○○○ 사랑장')가 문서에 없어요.")
  for (const t of source.tables) body.appendTable(t.copy())
  const all = blocks_(body)
  const block = all[all.length - 1]
  clearBlock_(block)
  return block
}

/** 복사한 표 비우기: 내용·목원 줄·피드백 */
function clearBlock_(block) {
  setCell_(labelCell_(block, '내용'), '')
  const mt = memberTable_(block)
  for (let r = mt.header + 1; r < mt.end; r++) {
    const row = mt.table.getRow(r)
    clearMemberRow_(row, mt.col)
  }
  if (mt.end + 1 < mt.table.getNumRows()) {
    const fb = mt.table.getRow(mt.end + 1)
    if (fb.getNumCells() > 0) setCell_(fb.getCell(0), '')
  }
}

function clearMemberRow_(row, col) {
  const at = (c) => (c >= 0 && c < row.getNumCells() ? row.getCell(c) : null)
  setCell_(at(col.name), '')
  setCell_(at(col.att), '/')
  setCell_(at(col.reason), '')
  setCell_(at(col.bible), '')
  setCell_(at(col.prayer), '')
}

/* ── 사랑장 표 묶음(블록) 찾기 ─────────────────────────────
 * 블록 = '… 나눔지 - ○○○ 사랑장' 제목이 있는 요소부터 다음 제목 전까지
 */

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

function labelValue_(block, label) {
  const cell = labelCell_(block, label)
  return cell ? cell.getText() : ''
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

function fillBlock_(block, w, g, dateLabel) {
  // 제목·목자·날짜·내용
  block.elements.forEach((el) => {
    if (TITLE_RE.test(textOf_(el))) el.replaceText('나눔지\\s*-\\s*.+?\\s*사랑장', '나눔지 - ' + g.leader + ' 사랑장')
  })
  if (w.shepherd) setCell_(labelCell_(block, '목자'), w.shepherd + ' 형제')
  setCell_(labelCell_(block, '날짜'), dateLabel)
  if (w.content) setCell_(labelCell_(block, '내용'), w.content)

  // 목원 줄: 보통 목원은 위에서부터, last(목자)는 표의 맨 아래 줄에 고정
  const mt = memberTable_(block)
  const at = (row, c) => (c >= 0 && c < row.getNumCells() ? row.getCell(c) : null)
  const nameAt = (r) => nameOnly_(mt.table.getRow(r).getCell(mt.col.name).getText())
  const lastOnes = g.members.filter((m) => m.last)
  const normal = g.members.filter((m) => !m.last)
  const pinned = () => (lastOnes.length ? mt.end - lastOnes.length : mt.end) // 보통 목원이 쓸 수 있는 끝(미포함)
  const addRowAt = (idx) => {
    const row = mt.table.insertTableRow(idx, mt.table.getRow(Math.max(mt.header + 1, idx - 1)).copy())
    clearMemberRow_(row, mt.col)
    mt.end++
    return row
  }
  // 줄 모양 기준: 머리줄 바로 아래 첫 목원 줄 (아래쪽 줄의 줄 간격이 깨져 글자가 겹치는 일이 있어서 맞춰 줌)
  const ref = mt.table.getRow(mt.header + 1)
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

  // 맨 아래 고정 줄이 모자라면(빈 표에 줄이 너무 적으면) 늘림
  while (lastOnes.length && mt.end - (mt.header + 1) < lastOnes.length + 1) addRowAt(mt.end)

  for (const m of normal) {
    let r = -1
    for (let k = mt.header + 1; k < pinned(); k++) if (nameAt(k) === nameOnly_(m.name)) { r = k; break }
    if (r < 0) for (let k = mt.header + 1; k < pinned(); k++) if (nameAt(k) === '') { r = k; break }
    // 빈 줄이 없으면 고정 줄 바로 위에 한 줄 추가
    const row = r >= 0 ? mt.table.getRow(r) : addRowAt(pinned())
    write(row, m)
  }

  lastOnes.forEach((m, i) => {
    const target = pinned() + i
    // 다른 자리에 예전에 써 둔 내 줄이 있으면 비움
    for (let k = mt.header + 1; k < mt.end; k++) {
      if (k !== target && nameAt(k) === nameOnly_(m.name)) clearMemberRow_(mt.table.getRow(k), mt.col)
    }
    write(mt.table.getRow(target), m)
  })
}

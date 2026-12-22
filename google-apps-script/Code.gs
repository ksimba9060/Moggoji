/**
 * 모꼬지 목장 앱 → 구글 문서(목장 나눔지) 동기화
 *
 * 10분마다 앱 서버에서 '바뀐 주일'의 나눔지를 받아 문서에 씁니다.
 *  - 'YYYY년 목장나눔지' 탭 → 'YYYY년 M월' 하위 탭이 없으면 만듭니다.
 *  - 그 주·그 사랑장 표가 없으면 '기본 양식' 탭을 복사해서 만듭니다.
 *  - 이름(기수)·출석(예배/모임 O/X)·불참 사유·기도제목, 목자·날짜·내용을 채웁니다.
 *  - 앱에 없는 칸(성경 등)과 앱에 없는 사람의 줄은 건드리지 않습니다.
 *
 * 비밀값은 코드에 없습니다. [프로젝트 설정 → 스크립트 속성]에 넣습니다.
 *   DOC_ID   : 구글 문서 주소의 /d/ 와 /edit 사이 글자
 *   SYNC_KEY : 앱 '구글 독스 동기화' → '구글 문서 연결' → [연결 키 복사]
 *
 * 처음 한 번: 위 메뉴에서 setup 을 골라 ▶ 실행 → 권한 허용
 */

const SYNC_URL = 'https://vqoecnkdwdgcichhbnrs.supabase.co/functions/v1/docs-sync'
const TEMPLATE_TAB = '기본 양식'
const TITLE_RE = /나눔지\s*-\s*(.+?)\s*사랑장/

/* ── 실행 ─────────────────────────────────────────────── */

/** 처음 한 번: 10분마다 자동 실행 등록 + 바로 한 번 동기화 */
function setup() {
  const p = PropertiesService.getScriptProperties()
  if (!p.getProperty('DOC_ID') || !p.getProperty('SYNC_KEY')) {
    throw new Error('스크립트 속성에 DOC_ID 와 SYNC_KEY 를 먼저 넣어 주세요.')
  }
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'syncNow')
    .forEach((t) => ScriptApp.deleteTrigger(t))
  ScriptApp.newTrigger('syncNow').timeBased().everyMinutes(10).create()
  syncNow()
}

/** 바뀐 주일을 받아서 문서에 씀 (10분마다 자동) */
function syncNow() {
  const lock = LockService.getScriptLock()
  if (!lock.tryLock(5000)) return
  try {
    const res = call_({ action: 'pull' })
    const done = []
    for (const w of res.weeks || []) {
      writeWeek_(w)
      done.push(w.week)
    }
    call_({ action: 'ack', weeks: done, at: res.now })
  } catch (e) {
    try {
      call_({ action: 'error', message: String((e && e.message) || e) })
    } catch (_) {
      /* 서버에도 못 알리면 그냥 넘어감 */
    }
    throw e
  } finally {
    lock.releaseLock()
  }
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

/* ── 한 주 쓰기 ────────────────────────────────────────── */

function writeWeek_(w) {
  if (!w || !w.groups || !w.groups.length) return
  const yearId = ensureTab_(w.year + '년 목장나눔지', null)
  const monthId = ensureTab_(w.year + '년 ' + w.month + '월', yearId)

  const doc = DocumentApp.openById(docId_())
  const body = doc.getTab(monthId).asDocumentTab().getBody()
  for (const g of w.groups) {
    const block =
      findBlock_(body, g.leader, w.dateLabel) || findBlock_(body, g.leader, '') || appendTemplate_(doc, body)
    fillBlock_(block, w, g)
  }
  doc.saveAndClose()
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

function findBlock_(body, leader, date) {
  return blocks_(body).find((b) => nameOnly_(b.leader) === nameOnly_(leader) && norm_(labelValue_(b, '날짜')) === norm_(date))
}

/** '기본 양식' 탭 내용을 이 탭 끝에 복사하고 그 블록을 돌려줌 */
function appendTemplate_(doc, body) {
  const tpl = findTab_(doc, TEMPLATE_TAB, undefined)
  if (!tpl) throw new Error("'" + TEMPLATE_TAB + "' 탭이 없어요. 문서 맨 위에 만들어 주세요.")
  const src = tpl.tab.asDocumentTab().getBody()
  for (let i = 0; i < src.getNumChildren(); i++) {
    const el = src.getChild(i).copy()
    const t = el.getType()
    if (t === DocumentApp.ElementType.TABLE) body.appendTable(el)
    else if (t === DocumentApp.ElementType.LIST_ITEM) body.appendListItem(el)
    else if (t === DocumentApp.ElementType.PARAGRAPH) body.appendParagraph(el)
  }
  const all = blocks_(body)
  if (!all.length) throw new Error("'" + TEMPLATE_TAB + "' 탭에 '나눔지 - ○○○ 사랑장' 제목이 없어요.")
  return all[all.length - 1]
}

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

/** 칸 글씨만 바꾸고 모양(정렬·글꼴)은 첫 문단 것을 그대로 */
function setCell_(cell, text) {
  if (!cell) return
  while (cell.getNumChildren() > 1) cell.removeChild(cell.getChild(cell.getNumChildren() - 1))
  const first = cell.getChild(0)
  if (first.getType() === DocumentApp.ElementType.PARAGRAPH) first.asParagraph().setText(text)
  else if (first.getType() === DocumentApp.ElementType.LIST_ITEM) first.asListItem().setText(text)
  else cell.setText(text)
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
      const col = { name: -1, att: -1, reason: -1, prayer: -1 }
      for (let c = 0; c < row.getNumCells(); c++) {
        const t = norm_(row.getCell(c).getText())
        if (col.name < 0 && t.indexOf('이름') === 0) col.name = c
        else if (col.att < 0 && t.indexOf('출석') >= 0) col.att = c
        else if (col.reason < 0 && t.indexOf('불참') >= 0) col.reason = c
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
  // 제목·목자·날짜·내용
  block.elements.forEach((el) => {
    if (TITLE_RE.test(textOf_(el))) el.replaceText('나눔지\\s*-\\s*.+?\\s*사랑장', '나눔지 - ' + g.leader + ' 사랑장')
  })
  if (w.shepherd) setCell_(labelCell_(block, '목자'), w.shepherd + ' 형제')
  setCell_(labelCell_(block, '날짜'), w.dateLabel)
  if (w.content) setCell_(labelCell_(block, '내용'), w.content)

  // 목원 줄
  const mt = memberTable_(block)
  const cellOf = (row, c) => (c >= 0 && c < row.getNumCells() ? row.getCell(c) : null)
  for (const m of g.members) {
    let row = null
    for (let r = mt.header + 1; r < mt.end; r++) {
      if (nameOnly_(mt.table.getRow(r).getCell(mt.col.name).getText()) === nameOnly_(m.name)) {
        row = mt.table.getRow(r)
        break
      }
    }
    if (!row) {
      for (let r = mt.header + 1; r < mt.end; r++) {
        if (norm_(mt.table.getRow(r).getCell(mt.col.name).getText()) === '') {
          row = mt.table.getRow(r)
          break
        }
      }
    }
    if (!row) {
      // 빈 줄이 없으면 마지막 목원 줄을 복사해서 하나 더
      const last = mt.table.getRow(mt.end - 1)
      row = mt.table.insertTableRow(mt.end, last.copy())
      for (let c = 0; c < row.getNumCells(); c++) setCell_(row.getCell(c), '')
      setCell_(cellOf(row, mt.col.att), '/')
      mt.end++
    }
    setCell_(cellOf(row, mt.col.name), m.label)
    setCell_(cellOf(row, mt.col.att), m.att)
    if (mt.col.reason >= 0) setCell_(cellOf(row, mt.col.reason), m.reason)
    if (mt.col.prayer >= 0) setCell_(cellOf(row, mt.col.prayer), prayerText_(m.prayer))
  }
}

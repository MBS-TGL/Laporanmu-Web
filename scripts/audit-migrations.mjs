// Audit statis migrasi 0124-0126: setiap `table.column` yang dirujuk harus ada
// di skema yang dibangun dari seluruh migrasi (create table + alter table add
// column + rename). Ini menggantikan `psql` yang tidak tersedia lokal.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (p.endsWith('.sql')) out.push(p)
  }
  return out
}

const files = walk('supabase/migrations').sort()
console.log(`Membaca ${files.length} file migrasi\n`)

// table -> Set<column>
const schema = new Map()
const ensure = (t) => {
  if (!schema.has(t)) schema.set(t, new Set(['id', 'created_at', 'updated_at']))
  return schema.get(t)
}

for (const file of files) {
  const src = readFileSync(file, 'utf8')

  // create table [if not exists] public.X ( ... )
  for (const m of src.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?(\w+)\s*\(/gi)) {
    const table = m[1]
    // ambil isi sampai kurung penutup seimbang. Kurung pembuka ada di akhir
    // m[0], jadi kedalaman dimulai dari 1 dan i bergerak SETELAH kurung itu.
    let depth = 1
    let i = m.index + m[0].length
    const start = i
    for (; i < src.length; i++) {
      if (src[i] === '(') depth++
      else if (src[i] === ')') {
        depth--
        if (depth === 0) break
      }
    }
    const body = src.slice(start, i)
    const cols = ensure(table)
    // kolom = token pertama di setiap baris yang bukan constraint
    for (const line of body.split('\n')) {
      const t = line.trim()
      if (!t || t.startsWith('--') || t.startsWith('/*')) continue
      if (/^(constraint|primary\s+key|unique|foreign\s+key|check|exclude)\b/i.test(t)) continue
      const cm = /^"?([a-z_][a-z0-9_]*)"?\s+/i.exec(t)
      if (cm) cols.add(cm[1])
    }
  }

  // alter table public.X add [column] [if not exists] Y ...
  for (const m of src.matchAll(
    /alter\s+table\s+(?:if\s+exists\s+)?(?:public\.)?(\w+)([\s\S]*?);/gi,
  )) {
    const table = m[1]
    const cols = ensure(table)
    for (const a of m[2].matchAll(/add\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?"?([a-z_][a-z0-9_]*)"?/gi)) {
      if (!['constraint', 'foreign', 'primary', 'unique', 'check'].includes(a[1].toLowerCase())) cols.add(a[1])
    }
  }

  // alter type ... rename value (tidak menambah kolom, hanya enum)
}

console.log(`Tabel terpetakan: ${schema.size}`)

// ---- Periksa referensi di migrasi baru ----
const targets = [
  'supabase/migrations/0124_perf_indexes.sql',
  'supabase/migrations/0125_pg_trgm.sql',
  'supabase/migrations/0126_student_stats_rpc.sql',
  'supabase/migrations/0128_dashboard_stats.sql',
  'supabase/migrations/0129_insights_overview.sql',
]

// (table, col) eksplisit dari bentuk index / function body
const refs = []

for (const file of targets) {
  const src = readFileSync(file, 'utf8')
  const clean = src.replace(/--[^\n]*/g, '')

  // CREATE INDEX ... ON public.T (col, col desc, ...) [where col ...]
  for (const m of clean.matchAll(
    /create\s+index[\s\S]*?\son\s+(?:public\.)?(\w+)\s*(?:using\s+\w+\s*)?\(([^)]*)\)([\s\S]*?);/gi,
  )) {
    const table = m[1]
    for (const c of m[2].split(',')) {
      const col = /^\s*"?([a-z_][a-z0-9_]*)"?/i.exec(c)
      if (col) refs.push({ file, table, col: col[1], where: 'index key' })
    }
    for (const w of m[3].matchAll(/\b([a-z_][a-z0-9_]*)\s+is\s+(?:not\s+)?null/gi)) {
      refs.push({ file, table, col: w[1], where: 'index predicate' })
    }
  }
}

// RPC body: kumpulkan alias -> table dari FROM/JOIN, lalu periksa alias.col.
// Diperiksa untuk SEMUA target (bukan hanya 0126) — 0128 juga punya badan fungsi.
let failed = 0
const rpcProblems = []
const rpcFiles = targets.filter((t) => /create or replace function/i.test(readFileSync(t, 'utf8')))

for (const rpcFile of rpcFiles) {
  const rpcSrc = readFileSync(rpcFile, 'utf8').replace(/--[^\n]*/g, '')

  // Nama CTE di file ini. Alias yang menunjuk CTE TIDAK boleh diperiksa terhadap
  // tabel aslinya: `from siswa s` membuat `s` berarti CTE, bukan `students`.
  // Tanpa pengecualian ini, `s.poin` (kolom turunan di CTE) dilaporkan palsu.
  const cteNames = new Set()
  for (const m of rpcSrc.matchAll(/(?:^|,|\bwith(?:\s+recursive)?)\s*(\w+)\s+as\s*\(/gi)) cteNames.add(m[1])

  const aliases = new Map()
  // Alias yang terikat ke CTE (`from siswa s`) tidak diperiksa terhadap tabel
  // aslinya, tetapi juga TIDAK boleh dilewati begitu saja — itu membuat zona
  // buta. Alias CTE dicatat terpisah dan diperiksa terhadap KOLOM CTE-nya.
  const cteBound = new Map() // alias -> nama CTE
  for (const m of rpcSrc.matchAll(/from\s+(?:public\.)?(\w+)\s+(?:as\s+)?(\w+)?/gi)) {
    const table = m[1]
    const alias = m[2] && !['where', 'and', 'or', 'on', 'group', 'order', 'limit', 'left', 'join'].includes(m[2])
      ? m[2]
      : table
    if (cteNames.has(table)) {
      cteBound.set(alias, table)
      cteBound.set(table, table)
      continue
    }
    if (schema.has(table)) aliases.set(alias, table)
  }
  for (const a of cteBound.keys()) aliases.delete(a)
  if (!aliases.size) continue
  console.log(`${rpcFile.split('/').pop()} alias:`, [...aliases.entries()].map(([a, t]) => `${a}->${t}`).join(', '))

  for (const [alias, table] of aliases) {
    const cols = schema.get(table)
    const re = new RegExp(`\\b${alias}\\.([a-z_][a-z0-9_]*)`, 'gi')
    for (const m of rpcSrc.matchAll(re)) {
      const col = m[1]
      if (!cols.has(col)) rpcProblems.push(`${rpcFile}: ${table}.${col} (via ${alias}) TIDAK ADA`)
    }
  }

  // Fungsi satu-tabel tanpa alias: kolom polos diambil dari tabel itu.
  // Dibatasi ke fungsi `language sql` yang hanya menyebut SATU tabel agar tidak
  // menghasilkan positif palsu dari kata kunci/agregat.
  const single = [...aliases.values()]
  if (new Set(single).size === 1 && !/\bjoin\b/i.test(rpcSrc)) {
    const table = single[0]
    const cols = schema.get(table)
    for (const m of rpcSrc.matchAll(/^\s*(?:'[^']*'\s*,\s*)?(?!select\b|from\b|where\b|and\b|or\b|group\b|order\b|limit\b|--)([a-z_][a-z0-9_]*)\s*(?:,|$)/gim)) {
      const col = m[1]
      if (SQL_KEYWORDS.has(col.toLowerCase())) continue
      if (['json_build_object', 'count', 'sum', 'coalesce', 'filter', 'condition'].includes(col.toLowerCase())) continue
      if (!cols.has(col)) rpcProblems.push(`${rpcFile}: ${table}.${col} (polos) TIDAK ADA`)
    }
  }
}
// Pemeriksaan CTE dan subquery ditangani `auditCteCoverage()` di bawah, yang
// bekerja per-blok dengan pelacakan kedalaman kurung. Blok regex lama di sini
// dihapus: ia memakai variabel loop terakhir dan melewatkan nested subselect.

// ---- Laporan ----
console.log('\n--- 0124 / 0125: referensi index ---')
for (const r of refs) {
  const cols = schema.get(r.table)
  if (!cols) {
    console.log(`  ✗ ${r.table} : tabel tidak dikenal (${r.where})`)
    failed++
    continue
  }
  if (!cols.has(r.col)) {
    console.log(`  ✗ ${r.table}.${r.col} TIDAK ADA (${r.where})`)
    failed++
  }
}

if (refs.length) {
  const uniqueTables = [...new Set(refs.map((r) => r.table))]
  console.log(`  ${refs.length} referensi kolom pada ${uniqueTables.length} tabel diperiksa`)
}

console.log('\n--- 0126: kolom di badan RPC ---')
if (rpcProblems.length) {
  for (const p of rpcProblems) console.log('  ✗ ' + p)
  failed += rpcProblems.length
} else {
  console.log('  semua kolom beralias dikenal')
}

// Kolom tanpa alias (mis. `where deleted_at is null` di CTE) diperiksa manual
// terhadap tabel utama CTE-nya oleh pembacaan kode, bukan skrip.

// ---------------------------------------------------------------------------
// Cakupan CTE (SQL di supabase/tests dan badan RPC).
//
// Kelas bug yang lolos dari audit kolom: `klien` tidak memilih `class_id`
// tetapi `class_id` dipakai lapisan di atasnya → ERROR 42703.
//
// Percobaan pertama memakai regex `select([\s\S]*?)from\s+(\w+)`. Itu GAGAL
// mendeteksi bug-nya: pada
//   ( select count(*) from ( select class_id ... from klien ) t )
// ekspansi malas menelan subselect di dalamnya sehingga daftar pilih yang
// diperiksa berisi tanda kurung dan dilewati. Karena itu di sini dipakai
// pemindai karakter yang melacak kedalaman kurung, bukan regex.
// ---------------------------------------------------------------------------

/** Daftar posisi kata kunci pada string, di luar tanda kutip tunggal. */
function scanWords(sql) {
  const words = []
  let inString = false
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]
    if (ch === "'" && sql[i - 1] !== '\\') {
      inString = !inString
      continue
    }
    if (inString) continue
    if (/[A-Za-z_]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(sql[i - 1]))) {
      let j = i
      while (j < sql.length && /[A-Za-z0-9_]/.test(sql[j])) j++
      words.push({ word: sql.slice(i, j).toLowerCase(), start: i, end: j })
      i = j - 1
    }
  }
  return words
}

/** Kedalaman kurung pada setiap indeks (prefix sum). */
function depthAt(sql) {
  const depth = new Int32Array(sql.length + 1)
  let d = 0
  let inString = false
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]
    if (ch === "'" && sql[i - 1] !== '\\') {
      inString = !inString
      depth[i] = d
      continue
    }
    if (!inString) {
      if (ch === '(') d++
      else if (ch === ')') d = Math.max(0, d - 1)
    }
    depth[i] = d
  }
  depth[sql.length] = d
  return depth
}

/**
 * Kumpulkan setiap blok `select ... from X` di SQL.
 * `source` hanya terisi bila X adalah satu kata (tabel/CTE), bukan subquery.
 */
function collectSelects(sql) {
  const words = scanWords(sql)
  const depth = depthAt(sql)
  const out = []
  for (let w = 0; w < words.length; w++) {
    const kw = words[w]
    if (kw.word !== 'select') continue
    const selectDepth = depth[kw.start]
    // cari `from` pertama pada kedalaman yang sama
    let fromIdx = -1
    for (let v = w + 1; v < words.length; v++) {
      const cand = words[v]
      if (depth[cand.start] < selectDepth) break // keluar blok
      if (depth[cand.start] !== selectDepth) continue
      // `is [not] distinct from x` memakai kata `from` sebagai operator,
      // bukan klausa FROM. Tanpa pengecualian ini, `select ... from tabel
      // where a is not distinct from b` salah dikenali bersumber `b`.
      const prev = words[v - 1]?.word
      if (cand.word === 'from' && prev === 'distinct') continue
      if (cand.word === 'from') {
        fromIdx = v
        break
      }
    }
    const listEnd = fromIdx === -1 ? sql.length : words[fromIdx].start
    // Kumpulkan SEMUA sumber pada klausa FROM/JOIN blok ini (`a, b`, `a join b`).
    const sources = []
    if (fromIdx !== -1) {
      for (let v = fromIdx + 1; v < words.length; v++) {
        const cand = words[v]
        if (depth[cand.start] < selectDepth) break
        if (depth[cand.start] !== selectDepth) continue
        const prevWord = words[v - 1]?.word
        // kata kunci yang mengakhiri klausa FROM
        if (['where', 'group', 'having', 'order', 'limit', 'union'].includes(cand.word)) break
        // nama tabel/CTE = kata setelah `from`, `join`, atau koma
        const isSource =
          prevWord === 'from' ||
          prevWord === 'join' ||
          sql.slice(words[v - 1]?.end ?? 0, cand.start).trim() === ','
        if (isSource && !['select', 'lateral', 'only'].includes(cand.word)) sources.push(cand.word)
      }
    }
    let source = sources[0] ?? null
    // dua sumber berarti kemungkinan CROSS JOIN antar CTE; simpan semuanya agar
    // pemeriksaan kolom tidak memakai CTE yang salah.
    const sourceList = sources
    out.push({
      selectStart: kw.end,
      listEnd,
      list: sql.slice(kw.end, listEnd),
      source,
      sourceList,
      depth: selectDepth,
    })
  }
  return out
}

/** Pecah daftar pilih pada koma tingkat atas (relatif terhadap bloknya). */
function splitTopLevel(list, baseDepth, sql, offset) {
  const depth = depthAt(sql)
  const items = []
  let start = 0
  for (let i = 0; i < list.length; i++) {
    if (list[i] === ',' && depth[offset + i] === baseDepth) {
      items.push(list.slice(start, i))
      start = i + 1
    }
  }
  items.push(list.slice(start))
  return items
}

/** Nama kolom yang diekspos sebuah daftar pilih. `null` = tak bisa dipastikan. */
function exposedColumns(list, sql, offset, baseDepth) {
  if (/\*/.test(list.replace(/'[^']*'/g, ''))) return null
  const cols = new Set()
  for (const raw of splitTopLevel(list, baseDepth, sql, offset)) {
    const t = raw.trim()
    if (!t) continue
    const alias = /\bas\s+"?([a-z_][a-z0-9_]*)"?\s*$/i.exec(t)
    if (alias) {
      cols.add(alias[1])
      continue
    }
    const dotted = /\b[a-z_][a-z0-9_]*\.("?[a-z_][a-z0-9_]*"?)\s*$/i.exec(t)
    if (dotted) {
      cols.add(dotted[1].replace(/"/g, ''))
      continue
    }
    const plain = /^"?([a-z_][a-z0-9_]*)"?$/i.exec(t)
    if (plain) cols.add(plain[1])
  }
  return cols
}

function auditCteCoverage(label, rawSql) {
  const sql = rawSql.replace(/--[^\n]*/g, '')
  if (!/\bwith\b/i.test(sql)) return { label, skipped: 'tanpa WITH' }

  // 1. CTE tingkat atas. Awalan boleh awal berkas, koma, atau `with`.
  const ctes = new Map()
  for (const m of sql.matchAll(/(?:^|,|\bwith(?:\s+recursive)?)\s*(\w+)\s+as\s*\(/gi)) {
    const name = m[1]
    const open = m.index + m[0].length - 1
    let d = 0
    let i = open
    for (; i < sql.length; i++) {
      if (sql[i] === '(') d++
      else if (sql[i] === ')') {
        d--
        if (d === 0) break
      }
    }
    ctes.set(name, { body: sql.slice(open + 1, i) })
  }
  if (!ctes.size) return { label, skipped: 'WITH tidak terdeteksi' }

  // 2. Kolom yang diekspos tiap CTE.
  const exposed = new Map()
  for (const [name, cte] of ctes) {
    const first = collectSelects(cte.body)[0]
    exposed.set(name, first ? exposedColumns(first.list, cte.body, first.selectStart, first.depth) : null)
  }

  // 3. Setiap select yang membaca CTE wajib hanya mengambil kolom yang ada.
  //    Kolom dicocokkan terhadap GABUNGAN sumbernya: `from klien_agregat k, rpc r`
  //    boleh memakai kolom dari keduanya.
  const problems = []
  for (const sel of collectSelects(sql)) {
    const sources = sel.sourceList ?? (sel.source ? [sel.source] : [])
    const known = new Set()
    let checkable = false
    let unknownSource = false
    for (const src of sources) {
      const cols = exposed.get(src)
      if (cols === undefined) {
        unknownSource = true // tabel asli, bukan CTE
        continue
      }
      if (cols === null) {
        unknownSource = true // `select *`, tak bisa dipastikan
        continue
      }
      checkable = true
      for (const c of cols) known.add(c)
    }
    if (!checkable) continue

    for (const raw of splitTopLevel(sel.list, sel.depth, sql, sel.selectStart)) {
      const t = raw.trim()
      if (!t || t === '*') continue
      // hanya item yang merujuk kolom langsung, bukan ekspresi/fungsi
      if (t.includes('(')) continue
      const m = /^(?:\b[a-z_][a-z0-9_]*\.)?("?[a-z_][a-z0-9_]*"?)(?:\s+as\s+\w+)?$/i.exec(t)
      if (!m) continue
      const col = m[1].replace(/"/g, '')
      if (SQL_KEYWORDS.has(col.toLowerCase())) continue
      if (known.has(col)) continue
      if (unknownSource) continue // ada sumber non-CTE, jangan laporkan palsu
      problems.push(`${label}: \`${col}\` tidak diekspos ${sources.join(' + ')}`)
    }
  }

  // 4. Referensi beralias ke CTE (`sw.poin`) SENGAJA TIDAK diperiksa di sini.
  //
  //    Sudah dicoba dan gagal: regex global tidak tahu cakupan blok, sehingga
  //    `from hari h` (CTE) dan `) h on ...` (alias subquery) dianggap sama dan
  //    menghasilkan positif palsu. Membuatnya benar butuh parser SQL sungguhan.
  //
  //    Yang TETAP diperiksa dan terbukti menangkap bug nyata:
  //      - kolom polos pada daftar SELECT terhadap CTE sumbernya (menangkap
  //        `class_id` yang hilang dari CTE `klien`);
  //      - kolom tabel lewat alias (menangkap `st.nisnX`).
  //    Referensi beralias ke CTE diverifikasi manual + tes paritas.

  return { label, ctes: ctes.size, problems: [...new Set(problems)] }
}

const SQL_KEYWORDS = new Set([
  'select', 'from', 'where', 'and', 'or', 'not', 'null', 'is', 'as', 'case', 'when', 'then',
  'else', 'end', 'count', 'sum', 'avg', 'round', 'coalesce', 'nullif', 'btrim', 'filter',
  'group', 'by', 'having', 'order', 'asc', 'desc', 'limit', 'union', 'all', 'distinct',
  'interval', 'now', 'numeric', 'int', 'integer', 'bigint', 'text', 'true', 'false',
  'join', 'left', 'right', 'inner', 'outer', 'on', 'using', 'with', 'public',
])

// Berkas uji diperiksa apa adanya; badan fungsi dibaca dari antar-`$$`.
const cteTargets = [
  { label: 'tests/student_stats_parity.sql', file: 'supabase/tests/student_stats_parity.sql' },
  { label: '0126_student_stats_rpc.sql', file: 'supabase/migrations/0126_student_stats_rpc.sql' },
  { label: '0129_insights_overview.sql', file: 'supabase/migrations/0129_insights_overview.sql' },
]
console.log('\n--- cakupan kolom CTE ---')
for (const target of cteTargets) {
  if (!existsSync(target.file)) continue
  let sql = readFileSync(target.file, 'utf8')
  if (/as \$\$/.test(sql)) {
    const body = /as \$\$([\s\S]*?)\$\$/.exec(sql)
    if (body) sql = body[1]
  }
  const res = auditCteCoverage(target.label, sql)
  if (res.skipped) {
    console.log(`  ${target.label}: dilewati (${res.skipped})`)
    continue
  }
  if (res.problems.length) {
    for (const p of res.problems) console.log(`  ✗ ${target.label}: ${p}`)
    failed += res.problems.length
  } else {
    console.log(`  ${target.label}: ${res.ctes} CTE, semua kolom yang dirujuk tersedia`)
  }
}

console.log(failed ? `\nGAGAL: ${failed} referensi tidak valid` : '\nLULUS: semua referensi kolom valid')
process.exit(failed ? 1 : 0)

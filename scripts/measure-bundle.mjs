#!/usr/bin/env node
// Gerbang ukur bundle first-load.
//
// Membaca dist/index.html, mengambil setiap aset yang benar-benar diunduh pada
// load pertama (script module + preload + stylesheet), lalu menghitung ukuran
// raw dan gzip level 9. Ini bukan total seluruh build: chunk lazy (xlsx, jspdf,
// recharts, halaman) sengaja tidak dihitung karena baru diunduh saat dipakai.
//
// Pemakaian:
//   node scripts/measure-bundle.mjs           ukur + laporkan
//   node scripts/measure-bundle.mjs --check   gagal (exit 1) bila melewati budget
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join, basename, extname } from 'node:path'

const DIST = 'dist'
const CHECK = process.argv.includes('--check')

// Budget dinaikkan/diturunkan sadar, bukan otomatis. Angka ini boleh berubah
// hanya bersama catatan di MEMORY.md yang menjelaskan sebabnya.
const BUDGET = {
  entryGzipKB: 400,
  cssGzipKB: 7,
}

// Modul yang TIDAK boleh ada di ENTRY INTI (chunk yang dieksekusi sebelum
// router menentukan halaman). Chunk bersama yang hanya di-`modulepreload`
// (mis. react, select) sengaja tidak dihitung di sini: ia tidak memblokir
// eksekusi, tetapi tetap masuk total preload di bawah.
// `antdTable` = rc-table/rc-virtual-list, pembawa utama berat tabel antd.
const FORBIDDEN = ['xlsx', 'jspdf', 'recharts', 'papaparse', 'jsQR', 'jsbarcode', 'html2canvas', 'motion', 'antdTable']

function kb(bytes) {
  return bytes / 1024
}

function readHtml() {
  const path = join(DIST, 'index.html')
  if (!existsSync(path)) {
    console.error(`Tidak ada ${path}. Jalankan "npm run build" lebih dulu.`)
    process.exit(2)
  }
  return readFileSync(path, 'utf8')
}

// Aset first-load: semua <script> module, <link rel="modulepreload">, dan
// <link rel="stylesheet">. Aset <link rel="icon"> dan manifest diabaikan.
function firstLoadAssets(html) {
  const refs = new Set()
  for (const m of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) refs.add(m[1])
  for (const m of html.matchAll(/<link\b[^>]*\bhref="([^"]+)"/g)) {
    const tag = m[0]
    if (/rel="(modulepreload|stylesheet)"/.test(tag)) refs.add(m[1])
  }
  return [...refs].filter((ref) => /\.(js|css)$/.test(ref))
}

function measure(refs) {
  const rows = []
  let raw = 0
  let gz = 0
  for (const ref of refs) {
    const file = join(DIST, ref.replace(/^\//, ''))
    if (!existsSync(file)) {
      rows.push({ ref, missing: true })
      continue
    }
    const buf = readFileSync(file)
    const gzipped = gzipSync(buf, { level: 9 })
    raw += buf.length
    gz += gzipped.length
    rows.push({ ref, raw: buf.length, gz: gzipped.length, kind: extname(ref) === '.css' ? 'css' : 'js' })
  }
  return { rows, raw, gz }
}

// Cari jejak modul terlarang di dalam chunk entry. Hanya penanda yang muncul
// pada KODE, bukan pada peta modul chunk (nama berkas lazy seperti
// "assets/papaparse.min-*.js" selalu tercatat di peta dan tidak berarti kodenya
// ikut serta). Sourcemap tidak dipancarkan pada build produksi.
const SIGNATURES = {
  xlsx: ['XLSX.read(', 'XLSX.utils', 'sheet_to_json'],
  jspdf: ['getPDF', 'jsPDF'],
  recharts: ['ResponsiveContainer', 'recharts'],
  papaparse: ['Papa.parse', 'Papa.unparse'],
  jsQR: ['jsQR('],
  jsbarcode: ['JsBarcode('],
  html2canvas: ['html2canvasEnter'],
  motion: ['MotionConfigContext', 'VisualElement', 'AnimatePresence'],
  antdTable: ['rc-virtual-list', 'ant-table', 'TableBody'],
}

function scanForbidden(entryFiles) {
  const found = new Map()
  for (const file of entryFiles) {
    if (extname(file) !== '.js' || !existsSync(file)) continue
    // Buang daftar nama chunk (manifest preload Vite: "assets/AnimatePresence-xxxx.js")
    // sebelum memindai. Tanpa ini, nama file chunk lazy seperti
    // AnimatePresence-*.js atau motion-*.js memicu positif palsu seolah
    // kodenya ikut di entry — persis yang terjadi pada audit 2026-12-16.
    const src = readFileSync(file, 'utf8').replace(/assets\/[A-Za-z0-9_.-]+\.(?:js|css)/g, '')
    for (const name of FORBIDDEN) {
      if (found.has(name)) continue
      const hit = (SIGNATURES[name] ?? [name]).some((sig) => src.includes(sig))
      if (hit) found.set(name, basename(file))
    }
  }
  return found
}

const html = readHtml()
const assets = firstLoadAssets(html)
const { rows, raw, gz } = measure(assets)

// Entry inti = <script type="module"> saja. Ini chunk yang harus dieksekusi
// sebelum React bisa render apa pun. Sisanya (modulepreload) paralel dan tidak
// memblokir eksekusi, jadi diperiksa terpisah.
const coreAssets = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1])
const coreFiles = coreAssets.map((ref) => join(DIST, ref.replace(/^\//, '')))
const allJsFiles = rows.filter((r) => r.kind === 'js' && !r.missing).map((r) => join(DIST, r.ref.replace(/^\//, '')))
const preloadFiles = allJsFiles.filter((f) => !coreFiles.includes(f))

const jsRows = rows.filter((r) => r.kind === 'js' && !r.missing)
const cssRows = rows.filter((r) => r.kind === 'css' && !r.missing)
const jsGz = jsRows.reduce((sum, r) => sum + r.gz, 0)
const cssGz = cssRows.reduce((sum, r) => sum + r.gz, 0)

const coreGz = coreAssets.reduce((sum, ref) => {
  const file = join(DIST, ref.replace(/^\//, ''))
  return existsSync(file) ? sum + gzipSync(readFileSync(file), { level: 9 }).length : sum
}, 0)

const forbiddenCore = scanForbidden(coreFiles)
const forbiddenPreload = scanForbidden(preloadFiles)

console.log('\nAset first-load')
console.log('─'.repeat(72))
for (const row of rows) {
  if (row.missing) {
    console.log(`${row.ref.padEnd(44)} TIDAK ADA`)
    continue
  }
  console.log(
    `${row.ref.replace(/^\/assets\//, '').padEnd(44)}${kb(row.raw).toFixed(1).padStart(9)} KB raw${kb(row.gz).toFixed(1).padStart(8)} KB gz`,
  )
}
console.log('─'.repeat(72))
console.log(
  `Total first load${''.padEnd(28)}${kb(raw).toFixed(1).padStart(9)} KB raw${kb(gz).toFixed(1).padStart(8)} KB gz`,
)
console.log(`  JS${''.padEnd(42)}${kb(jsGz).toFixed(1).padStart(8)} KB gz`)
console.log(`  CSS${''.padEnd(41)}${kb(cssGz).toFixed(1).padStart(8)} KB gz`)
console.log(`  entry inti${''.padEnd(32)}${kb(coreGz).toFixed(1).padStart(8)} KB gz`)

// Modul berat yang seharusnya tidak ada di jalur awal.
const coreProblems = [...forbiddenCore.entries()].map(([name, where]) => `${name} (di ${where})`)
const preloadHits = [...forbiddenPreload.entries()].map(([name, where]) => `${name} (di ${where})`)

console.log('\nModul berat di entry inti (harus kosong)')
console.log(coreProblems.length ? `  MASIH ADA: ${coreProblems.join(', ')}` : '  bersih')
console.log('Modul berat di chunk preload (laporan, tidak memblokir)')
console.log(preloadHits.length ? `  ada: ${preloadHits.join(', ')}` : '  bersih')

// Ukuran seluruh build, sebagai konteks (bukan gerbang).
const assetDir = join(DIST, 'assets')
if (existsSync(assetDir)) {
  const all = readdirSync(assetDir).filter((f) => /\.(js|css)$/.test(f))
  let allRaw = 0
  for (const f of all) allRaw += readFileSync(join(assetDir, f)).length
  console.log(`\nSeluruh build (termasuk chunk lazy): ${all.length} file JS/CSS, ${(allRaw / 1024 / 1024).toFixed(2)} MB raw`)
}

const problems = []
if (coreProblems.length) problems.push(`modul berat di entry inti: ${coreProblems.join(', ')}`)
if (CHECK && kb(jsGz) > BUDGET.entryGzipKB) problems.push(`entry JS ${kb(jsGz).toFixed(1)} KB > budget ${BUDGET.entryGzipKB} KB`)
if (CHECK && kb(cssGz) > BUDGET.cssGzipKB) problems.push(`CSS ${kb(cssGz).toFixed(1)} KB > budget ${BUDGET.cssGzipKB} KB`)

console.log(`\nBudget${CHECK ? ' (mode --check)' : ' (mode lapor saja)'}`)
console.log(`  entry JS (semua preload) ${kb(jsGz).toFixed(1).padStart(7)} KB / ${BUDGET.entryGzipKB} KB`)
console.log(`  CSS                       ${kb(cssGz).toFixed(1).padStart(7)} KB / ${BUDGET.cssGzipKB} KB`)
console.log(`  entry inti (script module) ${kb(coreGz).toFixed(1).padStart(6)} KB (tanpa budget; turun = lebih cepat render pertama)`)

if (problems.length) {
  console.log('\nGAGAL:')
  for (const p of problems) console.log(`  - ${p}`)
  process.exit(1)
}
console.log('\nLULUS')

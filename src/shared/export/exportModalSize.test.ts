// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(process.cwd(), 'src')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return path.endsWith('.tsx') && !path.endsWith('.test.tsx') ? [path] : []
  })
}

/** Properti tiap pemakaian `<ExportModal>` / `<SharedExportModal>` di satu file. */
function exportTags(source: string): string[] {
  const tags: string[] = []
  for (const match of source.matchAll(/<(?:Shared)?ExportModal\b/g)) {
    const end = source.indexOf('/>', match.index)
    if (end === -1) continue
    tags.push(source.slice(match.index, end + 2))
  }
  return tags
}

describe('ukuran modal ekspor', () => {
  it('tidak ada pemakai yang mengatur size sendiri', () => {
    const offenders = sourceFiles(SRC)
      .filter((file) => readFileSync(file, 'utf8').includes('shared/export/ExportModal'))
      .flatMap((file) =>
        exportTags(readFileSync(file, 'utf8'))
          .filter((tag) => /\bsize=/.test(tag))
          .map((tag) => `${relative(SRC, file)}: ${tag.replace(/\s+/g, ' ').slice(0, 90)}`),
      )

    expect(offenders).toEqual([])
  })

  it('default shared ExportModal adalah xl', () => {
    const source = readFileSync(join(SRC, 'shared/export/ExportModal.tsx'), 'utf8')

    expect(source).toContain("size = 'xl'")
  })
})

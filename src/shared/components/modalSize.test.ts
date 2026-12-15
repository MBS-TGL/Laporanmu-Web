// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(process.cwd(), 'src')
const ALLOWED_SIZES = new Set(['sm', 'md', 'lg', 'xl'])

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return path.endsWith('.tsx') && !path.endsWith('.test.tsx') ? [path] : []
  })
}

/** Properti tiap pemakaian `<AppModal ...>` dengan batas tag yang sadar kurawal. */
function appModalTags(source: string): string[] {
  const tags: string[] = []
  let index = 0
  while ((index = source.indexOf('<AppModal', index)) !== -1) {
    let depth = 0
    let quote: string | null = null
    let end = -1
    for (let i = index + 9; i < source.length; i += 1) {
      const c = source[i]
      if (quote) {
        if (c === quote && source[i - 1] !== '\\') quote = null
        continue
      }
      if (c === "'" || c === '"' || c === '`') quote = c
      else if (c === '{') depth += 1
      else if (c === '}') depth -= 1
      else if (c === '>' && depth === 0) {
        end = i
        break
      }
    }
    if (end !== -1) tags.push(source.slice(index, end + 1))
    index += 9
  }
  return tags
}

const files = sourceFiles(SRC).map((file) => ({ file, source: readFileSync(file, 'utf8') }))

describe('ukuran modal', () => {
  it('tidak ada AppModal yang memakai lebar manual', () => {
    const offenders = files.flatMap(({ file, source }) =>
      appModalTags(source)
        .filter((tag) => /\bwidth=/.test(tag))
        .map((tag) => `${relative(SRC, file)}: ${tag.replace(/\s+/g, ' ').slice(0, 90)}`),
    )

    expect(offenders).toEqual([])
  })

  it('size literal hanya memakai token ModalSize', () => {
    const offenders = files.flatMap(({ file, source }) =>
      appModalTags(source).flatMap((tag) =>
        [...tag.matchAll(/\bsize=["']([a-z]+)["']/g)]
          .filter((match) => !ALLOWED_SIZES.has(match[1]))
          .map((match) => `${relative(SRC, file)}: size="${match[1]}"`),
      ),
    )

    expect(offenders).toEqual([])
  })
})

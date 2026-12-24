import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'

test('Every arcade page opts out of indexing, including standalone games', () => {
  for (const root of ['site', 'games']) {
    for (const path of readdirSync(root, {recursive: true})) {
      if (!path.endsWith('.html')) continue
      const document = readFileSync(join(root, path), 'utf8')
      const head = document.split('</head>')[0]
      assert.match(head, /<meta name="robots" content="noindex, nofollow"/i, path)
    }
  }
})

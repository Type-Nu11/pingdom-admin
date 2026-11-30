import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

const moves = JSON.parse(readFileSync('tests/fixtures/workspace-feature-moves.json', 'utf8'))
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const file = `${dir}/${entry.name}`
  return entry.isDirectory() ? walk(file) : [file]
})

test('remaining operational files have a single feature or shared owner', () => {
  assert.equal(new Set(Object.values(moves)).size, Object.keys(moves).length)
  for (const [oldPath, currentPath] of Object.entries(moves)) {
    assert.equal(existsSync(oldPath), false, oldPath)
    assert.ok(existsSync(currentPath), currentPath)
  }
  assert.deepEqual(readdirSync('src/pages', { withFileTypes: true })
    .filter(entry => entry.isDirectory() && readdirSync(`src/pages/${entry.name}`).length)
    .map(entry => entry.name).sort(), ['login', 'notFound'])
})

test('router lazy-loads migrated pages from their feature, not a common barrel', () => {
  const router = readFileSync('src/app/router/Router.tsx', 'utf8').replace(/\s+/g, '')
  for (const file of Object.values(moves).filter(file => /\/pages\/\w+Page\.tsx$/.test(file))) {
    const specifier = file.replace(/^src\//, '../../').replace(/\.tsx$/, '')
    assert.ok(router.includes(`lazy(()=>import('${specifier}'))`) ||
      router.includes(`lazy(()=>import('${specifier}'),)`), specifier)
  }
})

test('active source and functional tests do not import retired workspace paths', () => {
  const oldPaths = new Set(Object.keys(moves).flatMap(file => [file, file.replace(/\.[^.]+$/, '')]))
  for (const file of ['src','tests'].flatMap(walk).filter(path => /\.[cm]?[jt]sx?$/.test(path))) {
    const tree = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
    function visit(node) {
      if (ts.isStringLiteralLike(node)) assert.ok(!oldPaths.has(node.text.replace(/^\//, '')), `${file}: ${node.text}`)
      ts.forEachChild(node, visit)
    }
    visit(tree)
  }
})

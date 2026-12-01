import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { test } from 'node:test'
import ts from 'typescript'

const root = resolve(import.meta.dirname, '..')
const baseline = JSON.parse(readFileSync(new URL('./fixtures/admin-review-styles-baseline.json', import.meta.url), 'utf8'))
const parse = file => ts.createSourceFile(file, readFileSync(resolve(root, file), 'utf8'), ts.ScriptTarget.Latest, true)
const declarations = source => source.statements.filter(ts.isVariableStatement)
  .map(node => [node.declarationList.declarations[0].name.getText(source), node.getText(source)])
const hash = values => createHash('sha256').update(JSON.stringify(values)).digest('hex')

function sourceFiles(directory) {
  return readdirSync(resolve(root, directory), { withFileTypes: true }).flatMap(entry => {
    const file = `${directory}/${entry.name}`
    return entry.isDirectory() ? sourceFiles(file) : /\.[cm]?[jt]sx?$/.test(file) ? [file] : []
  })
}

function dependencies(source) {
  const specifiers = []
  function visit(node) {
    let specifier
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) specifier = node.moduleSpecifier
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) specifier = node.arguments[0]
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) specifier = node.argument.literal
    if (specifier && ts.isStringLiteralLike(specifier) && specifier.text.startsWith('.')) {
      specifiers.push(relative(root, resolve(root, dirname(source.fileName), specifier.text)).replaceAll('\\', '/'))
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return specifiers
}

test('shared and feature-owned review styles retain their original declarations in order', () => {
  for (const [common, expected] of Object.entries(baseline)) {
    for (const [path, count, signature] of [
      [common, expected.commonDeclarations, expected.commonHash],
      [expected.feature, expected.featureDeclarations, expected.featureHash],
    ]) {
      const styles = declarations(parse(path))
      assert.equal(styles.length, count, path)
      assert.equal(hash(styles), signature, path)
    }
    assert.ok(!parse(common).statements.some(ts.isExportDeclaration), `${common} should own styles, not re-export them`)
  }
})

test('only the owning features may import the page styles; shared review styles do not depend on features', () => {
  const privatePaths = new Map(Object.values(baseline).map(({ feature }) => [
    feature.replace(/\.ts$/, ''), dirname(dirname(feature)),
  ]))
  for (const file of [...sourceFiles('src'), ...sourceFiles('tests/browser')]) {
    for (const target of dependencies(parse(file))) {
      const owner = privatePaths.get(target.replace(/\.ts$/, ''))
      if (owner) assert.ok(file.startsWith(owner + '/'), `${file} -> ${target}`)
      if (Object.hasOwn(baseline, file)) assert.ok(!target.startsWith('src/features/'), `${file} -> ${target}`)
    }
  }
})

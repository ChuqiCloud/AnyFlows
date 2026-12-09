import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const generated = new URL('reference/generated/', root)
const source = await readFile(new URL('../web-next/openapi/openapi.json', root), 'utf8')
const contract = JSON.parse(source)
const methods = new Set(['get', 'put', 'post', 'delete', 'patch', 'head', 'options', 'trace'])
const names = new Map([['crate::http_extensions', '扩展发现'], ['Merchant pool', '商户共享池']])
const authNames = { apiKeyAuth: '模型 Key', bearerAuth: '登录会话', personalAccessTokenBearer: '系统 API Token' }
const groups = new Map()
const escape = value => String(value).replace(/[&<>{}]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '{': '&#123;', '}': '&#125;' })[char])
const heading = value => escape(value).replace(/([\\`*_[\]#!|])/g, '\\$1').replace(/\s+/g, ' ').trim()
const slug = value => createHash('sha256').update(value).digest('hex').slice(0, 16)

function resolve(value) {
  if (!value?.$ref?.startsWith('#/')) return value
  return value.$ref.slice(2).split('/').reduce((parent, key) =>
    parent?.[key.replace(/~1/g, '/').replace(/~0/g, '~')], contract) ?? value
}

function authLabel(security) {
  if (!security) return '契约未标注'
  if (!security.length) return '无需认证'
  return security.map(option =>
    Object.keys(option).map(key => authNames[key] || key).join(' + ') || '无需认证').join(' 或 ')
}

function details(title, value) {
  return '<details><summary>' + escape(title) + '</summary><pre v-pre>' +
    escape(JSON.stringify(value, null, 2)) + '</pre></details>'
}

function contentDetails(content) {
  return Object.entries(content || {}).map(([type, media]) => details(type, resolve(media.schema) ?? media))
}

function describe(path, method, operation, commonParameters) {
  const title = operation.summary || operation.operationId || method.toUpperCase() + ' ' + path
  const blocks = [
    '## ' + heading(title) + ' {#op-' + slug(method + ' ' + path) + '}',
    '<p><code v-pre>' + escape(method.toUpperCase() + ' ' + path) + '</code></p>',
    '认证方式：' + escape(authLabel(operation.security ?? contract.security)),
  ]
  if (operation.description) blocks.push('<p v-pre>' + escape(operation.description) + '</p>')
  if (operation['x-anyflows-pat-scopes']?.length) {
    blocks.push('令牌权限：' + operation['x-anyflows-pat-scopes'].map(scope => '<code v-pre>' + escape(scope) + '</code>').join('、'))
  }
  const parameters = new Map()
  for (const entry of [...commonParameters, ...(operation.parameters || [])]) {
    const parameter = resolve(entry)
    parameters.set(parameter.in + '/' + parameter.name, parameter)
  }
  if (parameters.size) blocks.push(details('路径、查询和请求头参数', [...parameters.values()]))
  if (operation.requestBody) {
    const body = resolve(operation.requestBody)
    blocks.push('**请求体**' + (body.required ? '（必填）' : ''), ...contentDetails(body.content))
  }
  for (const [status, definition] of Object.entries(operation.responses || {})) {
    const response = resolve(definition)
    blocks.push('<p v-pre><strong>' + escape(status) + '</strong> ' + escape(response.description || '') + '</p>', ...contentDetails(response.content))
  }
  return blocks.join('\n\n')
}

for (const [path, item] of Object.entries(contract.paths)) {
  for (const [method, operation] of Object.entries(item)) {
    if (!methods.has(method)) continue
    const tag = operation.tags?.[0] || '其他接口'
    const group = names.get(tag) || tag
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group).push(describe(path, method, operation, item.parameters || []))
  }
}
if (!groups.size) throw new Error('OpenAPI 文件中没有可发布的接口')

await mkdir(generated, { recursive: true })
const live = new Set()
const index = ['# 按功能查接口', '选择功能后，用本页目录定位操作。展开返回状态下的媒体类型，可查看字段类型、必填项和引用名称。']
for (const [name, entries] of [...groups].sort(([a], [b]) => a.localeCompare(b, 'zh-CN'))) {
  const id = 'group-' + slug(name)
  live.add(id + '.md')
  index.push('- [' + heading(name) + '](./' + id + ')（' + entries.length + ' 项）')
  await writeFile(new URL(id + '.md', generated), '# ' + heading(name) + '\n\n[全部接口分类](./)\n\n' + entries.join('\n\n') + '\n')
}
for (const filename of await readdir(generated)) {
  if (/^group-[a-f0-9]{16}\.md$/.test(filename) && !live.has(filename)) await unlink(new URL(filename, generated))
}
await writeFile(new URL('index.md', generated), index.slice(0, 2).join('\n\n') + '\n\n' + index.slice(2).join('\n') + '\n')
await writeFile(new URL('public/openapi.json', root), source)

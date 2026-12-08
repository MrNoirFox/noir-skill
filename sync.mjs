#!/usr/bin/env node
/**
 * sync.mjs —— 把 DSH 用户技能目录同步到本仓库
 *
 * 用法：
 *   node sync.mjs                 从 ~/.dsh/skills 同步到本目录
 *   node sync.mjs --source <dir>  指定源目录
 *   node sync.mjs --dry-run       只打印计划，不写文件
 *   node sync.mjs --no-prune      不删除源里已不存在的 skill
 *
 * 边界：只处理源目录的一级条目（含 SKILL.md 的目录包与平铺 .md）；跳过
 *       隐藏项、node_modules 与任何名字含 .bak 的文件；不碰 README、
 *       .gitignore、本脚本等非 skill 文件。
 *
 * 方向：以 DSH 运行目录为准，仓库是快照。日常改 skill 改 ~/.dsh/skills，
 *       提交前跑一次本脚本。
 */

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = dirname(fileURLToPath(import.meta.url))

function parseArgs(argv) {
  const options = { source: '', dryRun: false, prune: true }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--no-prune') options.prune = false
    else if (arg === '--source') {
      options.source = argv[index + 1] ?? ''
      index += 1
    } else {
      throw new Error('未知参数：' + arg)
    }
  }
  return options
}

function defaultSource() {
  const configured = (process.env.DSH_HOME ?? '').trim()
  const home = configured === '' ? join(homedir(), '.dsh') : configured
  return join(home, 'skills')
}

function isIgnored(name) {
  return name.startsWith('.') || name.toLowerCase().includes('.bak') || name === 'node_modules'
}

function isSkillEntry(fullPath, name) {
  let info
  try {
    info = statSync(fullPath)
  } catch {
    return false
  }
  if (info.isDirectory()) return existsSync(join(fullPath, 'SKILL.md'))
  // 平铺 skill 只认 kebab-case 的 .md；README / LICENSE 这类不会被当成 skill。
  if (info.isFile()) return /^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(name)
  return false
}

function copyTree(source, target, stats) {
  const info = statSync(source)
  if (info.isDirectory()) {
    mkdirSync(target, { recursive: true })
    for (const name of readdirSync(source)) {
      if (isIgnored(name)) continue
      copyTree(join(source, name), join(target, name), stats)
    }
    return
  }
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(source, target)
  stats.files += 1
}

function collectSkills(root) {
  const entries = new Map()
  for (const name of readdirSync(root)) {
    if (isIgnored(name)) continue
    const fullPath = join(root, name)
    if (!isSkillEntry(fullPath, name)) continue
    entries.set(name, fullPath)
  }
  return entries
}

const options = parseArgs(process.argv.slice(2))
const source = resolve(options.source === '' ? defaultSource() : options.source)
const target = repoRoot

if (!existsSync(source)) {
  console.error('源目录不存在：' + source)
  process.exit(1)
}

const sourceSkills = collectSkills(source)
const targetSkills = collectSkills(target)
const stats = { added: 0, updated: 0, removed: 0, files: 0 }

for (const [name, fullPath] of sourceSkills) {
  const destination = join(target, name)
  const existed = targetSkills.has(name)
  if (options.dryRun) {
    console.log((existed ? 'update ' : 'add    ') + name)
  } else {
    if (existsSync(destination)) rmSync(destination, { recursive: true, force: true })
    copyTree(fullPath, destination, stats)
  }
  if (existed) stats.updated += 1
  else stats.added += 1
}

if (options.prune) {
  for (const [name] of targetSkills) {
    if (sourceSkills.has(name)) continue
    if (options.dryRun) {
      console.log('remove ' + name)
    } else {
      rmSync(join(target, name), { recursive: true, force: true })
    }
    stats.removed += 1
  }
}

if (options.dryRun) {
  console.log('（dry-run）源：' + source)
} else {
  console.log('同步完成：新增 ' + stats.added + '、更新 ' + stats.updated + '、删除 ' + stats.removed + '、写入 ' + stats.files + ' 个文件')
  console.log('源：' + source)
  console.log('目标：' + target)
}

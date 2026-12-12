# noir-skill

个人 DeepSeek Harness（DSH）技能集合：11 个 skill，覆盖规划、调研、排错、检查、审查、笔记、教学与技能生成。

## 技能

| 技能 | 用途 |
|---|---|
| `noir-plan` | 用户提出会产生变更的需求时使用；只读调研、出方案、逐项确认后执行 |
| `noir-research` | 用户要求先查外部资料再出方案时使用；检索同类项目并判断最佳实践 |
| `noir-bugfix` | 出现异常、报错、崩溃、结果不对、明显变慢，或用户问「为什么这样 / 是不是有问题」时使用；先复现并量化，再判断改不改，最后修根因 |
| `noir-check-cleanup` | 用户要求清理代码库，或被 noir-plan / noir-bugfix 流程调用检查改动时使用；查文档、删代码、重构脏设计 |
| `noir-check-structure` | 用户要求审查模块边界与真相源，或被 noir-plan / noir-bugfix 流程调用检查改动时使用；只读找越界与重复契约 |
| `noir-comments` | 写或改代码注释时使用；按四行文件头与单行注释规范写并自检 |
| `noir-cost-review` | 评估改动长期是资产还是负债时使用；只读审查，不代改 |
| `noir-notes-read` | 每次对话开工前使用：先列分类、读 _index.md，命中再展开正文并给出可判定检查项 |
| `noir-notes-write` | 用户主动触发沉淀或复盘时使用；查同类、复盘、对话出稿、确认分类后落盘 |
| `noir-skill-creator` | 用户要新建 DSH skill 时使用；按统一规范生成 skill |
| `noir-teach` | 用户输入 `/noir-teach` 时使用；启发提问式分幕讲解 |

## 目录约定

一个 skill 一个目录，目录名就是技能名（kebab-case），目录下必须有 `SKILL.md`：

```
noir-skill/
  noir-plan/
    SKILL.md          # frontmatter: name / description
    rules/
    templates/
    examples/
  noir-bugfix/
    SKILL.md
```

`SKILL.md` 的 frontmatter 至少要有 `name` 与 `description`，`name` 与目录名一致。`description` 决定模型何时读它，要写清触发场景。

## 接入 DSH

DSH 从这几个根发现 skill（优先级从高到低）：

1. `<项目根>/.dsh/skills`
2. `<项目根>/.agents/skills`
3. `~/.dsh/skills`
4. `~/.agents/skills`

把某个 skill 目录复制或链接到 `~/.dsh/skills/<name>` 即可被 DSH 加载。本仓库以 `~/.dsh/skills` 为运行目录，仓库本身是快照。

## 同步

改完 `~/.dsh/skills` 里的 skill 后，在仓库根运行：

```bash
node sync.mjs            # 从 ~/.dsh/skills 同步到本仓库
node sync.mjs --dry-run  # 只看计划，不写文件
node sync.mjs --no-prune # 只新增/更新，不删除
node sync.mjs --source <dir>  # 指定其他源目录
```

脚本只同步「含 `SKILL.md` 的目录包」与 kebab-case 平铺 `.md`，跳过 `.bak` 与隐藏文件。

## License

MIT

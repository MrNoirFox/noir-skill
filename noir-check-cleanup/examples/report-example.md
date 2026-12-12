> **一句话结论**：这个仓库的文档只有一处硬伤，但代码里有两类该清的存量——一个没人调用的 v1 适配层，和一处为了兼容 v1 而越打越厚的订单分派逻辑；后者每加一个需求都要在原处再补一刀。
>
> 扫描范围：`src/`、`README.md`、`package.json` ｜ 依据：文档一致性、死代码、设计债

## 文档与事实不符

### README 的本地启动命令

- **声称**：`README.md:42` 的「本地开发」写的是 `npm run start:dev`。

- **实际**：`package.json` 的 scripts 段只有 `dev`、`build`、`test`，没有 `start:dev`；`dev` 在 `package.json:9`。

- **以谁为准**：代码。这段写的是「怎么把项目跑起来」，属于现状描述，不是产品意图。

- **怎么改**：只改 `README.md:42` 一行；不要顺手在 scripts 里补一个 `start:dev` 别名——那会让文档与脚本同时多出一份需要维护的对应关系。

- **会有什么代码**：

    ```md
    - npm run start:dev
    + npm run dev
    ```

## 可以删除

### `src/legacy/order-v1.ts` 整个文件

- **是什么**：把 v1 订单结构转成 v2 形状的适配层，2024 年迁移期间引入。

- **为什么能删**：五道关全部通过——全仓无 `import` 指向它；搜 `order-v1` 与 `legacy/order` 字符串无动态引用；不在公开 API 与 CLI 参数里；不在生成器输入范围；`README` 的「兼容 v1」一节已在两个月前的提交里删除；没有包含它的 fallback 分支或可选链。

- **删除风险**：无。

- **怎么验证**：`npm run typecheck && npm test` 全绿；再 `grep -r "order-v1\|the old adapt" src/` 确认无残留；跑一次 `npm run build` 确认没有打包期引用。

- **会有什么代码**：

    ```diff
    - src/legacy/order-v1.ts        （整个文件，58 行）
    - src/legacy/                  （目录随之空掉，一并删除）
    ```

### `scripts/gen-contract.mjs` 与 `src/generated/contract.ts`

- **是什么**：从组件 props 生成跨端契约，挂在检查链第 4 步与 `npm run setup` 里，每次提交与初始化都会运行。

- **为什么能删**：五道关全过——产物只有类型再导出，运行时无消费者；`grep contractSpecs` 只命中定义与生成器自身；文档提到它，但写的是「恢复卡片时使用」，属于意图不是现状；没有 fallback 或可选链依赖它。

- **删除风险**：需确认：是否还打算恢复展示卡片。若恢复，生成器要保留；不恢复则可删。见「需确认」第 1 条。

- **怎么验证**：`npm run check` 与 `npm run build` 全绿；`grep -r "gen-contract\|contractSpecs"` 确认无残留。

- **会有什么代码**：

    ```diff
    - scripts/gen-contract.mjs      （整个文件）
    - src/generated/contract.ts     （生成物）
    - package.json 的 check 链第 4 步与 setup 调用
    ```

## 设计别扭

### 订单处理用「两个可选参数 + 五处特判」代替分派

- **现状**：`src/order/processor.ts:88-140` 里，`processOrder` 的签名是 `(order, legacy?: boolean, refundMode?: 'partial' | 'full')`，函数体内有 5 处 `if (legacy)`，其中 3 处还要再判 `refundMode`；`order.status` 是 `string`，同一状态在 `processor.ts:95`、`ui/OrderBadge.tsx:12`、`tests/fixtures/orders.json` 里各写了一份字符串。

- **妥协痕迹**：最早只有 v1 订单，处理器按单一形状写就够；加 v2 时为了不动调用方，在参数末尾加了 `legacy?: boolean`，内部用分支兼容；后来 v2 要支持部分退款，又加了一个 `refundMode`，于是每个分支都要同时判断两个参数；现在再动任何一个分支，都要先确认另一个参数的取值，且测试只覆盖了 4 种组合中的 2 种。

- **正确形状**：用判别联合表达订单版本，`processOrder` 只按 `order.kind` 分派一次，退款模式作为 v2 订单的字段而不是独立参数；状态用一张常量表统一，处理器与展示都从它取。

- **重构边界**：改 `src/order/processor.ts`、`src/order/order.ts`、`src/types/order.ts` 三个文件；不动 `src/api/`（上游返回结构不变）与 `src/ui/`（只改取值来源，不改布局）。

- **会有什么代码**：

    ```ts
    // src/types/order.ts —— 用 kind 分派，取代 legacy?: boolean
    type Order =
      | { kind: 'v1'; id: string; status: OrderStatus }
      | { kind: 'v2'; id: string; status: OrderStatus; refund: 'partial' | 'full' };

    // src/order/processor.ts —— 只判一次
    export function processOrder(order: Order): Receipt {
      return order.kind === 'v1' ? processV1(order) : processV2(order);
    }
    ```

## 需确认（一问一答，不执行）

### 展示卡片还打算恢复吗

- **问题**：未来是否还会恢复模型侧的展示卡片？

- **两种答复的后果**：是 → 保留生成器与契约；否 → 删除 `scripts/gen-contract.mjs`、`src/generated/contract.ts`、检查链第 4 步与 setup 调用。

- **卡住的判据**：五道关里的「外部消费者」——产品意图未定。

---

已核对、无需处理：`README` 的部署章节（与脚本一致）、`src/api/`（无死代码）、`src/ui/`（无迁移残留）

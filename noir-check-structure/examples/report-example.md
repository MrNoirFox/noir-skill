> **一句话结论**：这个仓库是「有模块、无入口」——`api/` 与 `ui/` 各自成块，但没有一处承担对外契约；跨端事实有 3 处被复制，其中 2 处已经和源头漂移。
>
> 扫描范围：`src/` ｜ 依据：模块边界、单一真相源

## 模块边界

### api

- **功能**：封装 HTTP 调用与后端 DTO 归一化，供页面与测试台消费。

- **现状**：`api/` 下有 7 个文件，没有任何入口文件；外部一律按内部文件名直接引用。

- **问题**：
  - `api/orders.ts:22`、`ui/hooks/useOrders.ts:4`、`tests/orders.spec.ts:9` 三处都写 `../api/orders`，文件路径本身成了公共 API。
  - 改一次文件名要全仓搜字符串；`tsc` 只以「找不到模块」的形式报，不是结构性保护。

- **优化方案**：收束到 `src/api/`，入口放 `src/api/index.ts`，只暴露 `listOrders` / `getOrder` / `cancelOrder` 三个函数与 `Order`、`OrderStatus`、`Page` 三个类型；`http.ts` 降为内部实现，不进出口。当前消费者只有页面与测试台两类，不按子域多开入口，否则「该从哪进」要靠记忆。

- **会有什么代码**：

    ```
    src/api/
    ├── index.ts        ← 新增，唯一出口
    ├── orders.ts
    ├── orders-actions.ts
    ├── http.ts         ← 不再被外部引用
    └── types.ts
    ```

    ```ts
    // src/api/index.ts
    export { listOrders, getOrder } from './orders.js';
    export { cancelOrder } from './orders-actions.js';
    export type { Order, OrderStatus, Page } from './types.js';
    ```

    ```ts
    // 改前
    import { listOrders } from '../api/orders';
    // 改后
    import { listOrders } from '../api';
    ```

### utils

- **功能**：放跨模块复用的纯函数：日期格式化、金额、文案裁剪。

- **现状**：`utils/` 是扁平 12 个文件，被 6 个目录以深层路径引用；其中 `text.ts` 只被 `ui/` 内部使用。

- **问题**：
  - 真正跨层复用的工具与单一消费者使用的私有函数混在同一个目录里。
  - 直接加统一入口，会把只该在 `ui/` 内部用的实现暴露成公共契约，边界反而变宽。

- **优化方案**：先把 `text.ts` 整体迁到 `src/ui/text.ts`，再收束到 `src/utils/`，入口放 `src/utils/index.ts`，只暴露被两个及以上目录消费的 8 个函数。顺序不能反：先搬私有件再建入口，否则入口一建就把私有件固化成契约。

- **会有什么代码**：

    ```ts
    // src/utils/index.ts
    export { formatDate, formatMoney, truncate } from './format.js';
    // text.ts 不在出口里，已迁至 src/ui/text.ts
    ```

## 真相源

### 订单状态

- **功能**：一套状态取值与中文标签，后端返回、前端展示、测试台样例三处都要用。

- **现状**：三处各自维护——`api/types.ts:6` 是联合类型 `'pending' | 'paid' | 'shipped' | 'done'`，`ui/OrderCard.tsx:9` 手写了一张 4 键的标签表，`tests/fixtures/orders.json` 里手抄状态字符串。

- **问题**：
  - 加一个状态要改 3 处；漏改标签表不会报错，只会让新状态在页面上显示为空字符串。
  - fixture 漏改则测试覆盖不到该状态，同样是静默的。

- **优化方案**：在 `src/shared/order-status.ts` 定义唯一的一份常量表，从它派生 `OrderStatus` 类型与标签；DTO、组件、fixture 全部引用它，不再各写一份。

- **会有什么代码**：

    ```ts
    // src/shared/order-status.ts —— 唯一出处
    export const ORDER_STATUS = {
      pending: '待支付',
      paid: '已支付',
      shipped: '已发货',
      done: '已完成',
    } as const;

    export type OrderStatus = keyof typeof ORDER_STATUS;
    ```

    ```ts
    // 组件侧：不再手写标签表
    import { ORDER_STATUS, type OrderStatus } from '../shared/order-status';
    const label = (s: OrderStatus): string => ORDER_STATUS[s];
    ```

### 分页口径

- **功能**：`page` / `limit` / `offset` 三个字段的取值口径与默认值。

- **现状**：`api/http.ts:31` 有默认值，`ui/hooks/useOrders.ts:18` 又写了一遍，`tests/orders.spec.ts:44` 里硬编码了第三份。

- **问题**：
  - 默认值改一处，另两处不跟着变，且不会有任何编译错误。
  - 两处默认值当前已经不一致（`http.ts` 是 20，`useOrders.ts` 是 15），没人能从代码里看出哪个是准的。

- **优化方案**：只保留 `api/` 内部的默认值，由 `listOrders` 的入参默认值承担；`useOrders` 不传该字段，测试从 `api` 导出的小常量取断言值。

- **会有什么代码**：

    ```ts
    // src/api/orders.ts —— 默认值只在这里
    export const PAGE_SIZE = 20;
    export async function listOrders(input: { page?: number } = {}): Promise<Page<Order>> { … }
    ```

---

已检查、无需收敛：`http`（单文件工具）、`shared`（叶子类型层，被所有层引用且不依赖业务）

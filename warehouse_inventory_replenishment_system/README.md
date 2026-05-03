# 仓库库存补货管理系统

---

## 📋 当前验收状态

| 项目 | 状态 | 说明 |
|------|------|------|
| 代码编写 | ✅ 已完成 | 前后端代码全部编写完成 |
| 测试脚本 | ✅ 已准备 | `api-test.js` 严格断言模式，失败即退出 |
| 测试文档 | ✅ 已完成 | `API-TEST-GUIDE.md` 含完整 curl 命令 |
| 代码审查 | ✅ 已完成 | 业务逻辑已人工审查 |
| 关键 Bug | ✅ 已修复 | 采购到货 `change_type` 已修复为 `purchase_arrival` |
| **本地运行验证** | ⏳ **待执行** | **需在用户的 Node 环境中执行** |

**⚠️ 重要**: 本项目代码逻辑已审查通过，但本环境未安装 Node.js，因此**未执行真实运行验证**。请在本地 Node 环境执行 `node test/api-test.js` 进行最终验收。

---

## ✅ 关键业务点验收清单

### 1. 补货公式验收

| 验收项 | 公式 | 手动计算验证 (以 PROD001 为例) | 代码位置 |
|--------|------|--------------------------------|----------|
| 补货点 | `安全库存 + 日均销量 × 采购周期` | `30 + 5 × 14 = 100` | `replenishmentService.js:4` |
| 目标库存 | `安全库存 + 日均销量 × 采购周期 × 2` | `30 + 5 × 14 × 2 = 170` | `replenishmentService.js:8` |
| 建议补货量 | `max(0, ceil(目标库存 - 当前库存))` | `170 - 50 = 120` | `replenishmentService.js:9` |
| 是否需要补货 | `当前库存 <= 补货点` | `50 <= 100 → 是` | `replenishmentService.js:16` |

**PROD001 示例数据**:
| 字段 | 值 |
|------|-----|
| 当前库存 | 50 |
| 日均销量 | 5 |
| 安全库存 | 30 |
| 采购周期 | 14 |

---

### 2. 库存变更记录验收

**每条 inventory_changes 记录必须包含以下字段**:

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `change_type` | string | ✅ | 变更类型 |
| `quantity` | number | ✅ | 变更数量 (正数=增加, 负数=减少) |
| `previous_inventory` | number | ✅ | 变更前库存 |
| `new_inventory` | number | ✅ | 变更后库存 |
| `reason` | string | 否 | 变更原因 |
| `operator` | string | 否 | 操作人 |
| `reference_id` | string | 否 | 关联单号 (如采购单号) |

**数学验证规则**: `new_inventory = previous_inventory + quantity`

**代码位置**: `inventoryService.js:13-60` (使用数据库事务保证原子性)

---

### 3. 采购到货记录类型验收

**⚠️ 关键验收点**: 采购到货的 `change_type` 必须是 `purchase_arrival`，**不能是** `inbound`！

| 操作 | 预期 change_type | 错误值 | 代码位置 |
|------|-----------------|--------|----------|
| 手动入库 | `inbound` | - | `inventoryService.js:66-76` |
| 手动出库 | `outbound` | - | `inventoryService.js:78-88` |
| 库存调整 | `adjustment` | - | `inventoryService.js:131-156` |
| **采购到货** | **`purchase_arrival`** | ❌ `inbound` | `inventoryService.js:90-102` |

**修复历史**: 
- 原代码: `purchaseOrders.js` 调用 `inventoryService.inbound()` → `change_type='inbound'`
- 修复后: `purchaseOrders.js` 调用 `inventoryService.purchaseArrival()` → `change_type='purchase_arrival'`

---

## 🧪 测试链路覆盖表

**测试脚本位置**: `backend/test/api-test.js`

| 序号 | 测试链路 | 覆盖内容 | 验证类型 | 需本地 Node |
|------|---------|---------|----------|-------------|
| 1 | 健康检查 | `GET /api/health` 返回 `success: true` | 代码审查 + 运行验证 | ✅ |
| 2 | 商品列表 | 5 个示例商品，`inventory=50, daily_sales=5` | 代码审查 + 运行验证 | ✅ |
| 3 | 补货公式 | 手动计算与 API 返回值对比 | 代码审查 + 运行验证 | ✅ |
| 4 | 库存调整 | `products.inventory` 更新 + `inventory_changes` 新增记录 | 代码审查 + 运行验证 | ✅ |
| 5 | 入库操作 | `change_type='inbound'` | 代码审查 + 运行验证 | ✅ |
| 6 | 出库操作 | `change_type='outbound'` | 代码审查 + 运行验证 | ✅ |
| 7 | 创建采购单 | `status='pending'` | 代码审查 + 运行验证 | ✅ |
| 8 | 确认采购单 | `status='pending' → 'confirmed'` | 代码审查 + 运行验证 | ✅ |
| 9 | **采购收货 (关键)** | `status='delivered'` + `change_type='purchase_arrival'` | 代码审查 + 运行验证 | ✅ |
| 10 | 记录完整性 | `new_inventory = previous_inventory + quantity` | 代码审查 + 运行验证 | ✅ |

**测试脚本特性**:
- ✅ 严格断言模式，任何断言失败立即 `process.exit(1)`
- ✅ 详细打印每一步操作前后的状态
- ✅ 打印 `inventory_changes` 记录新增数量
- ✅ 验证每条记录的数学完整性

**运行测试命令**:
```bash
cd backend
npm start                    # 终端 1: 启动服务
node test/api-test.js        # 终端 2: 运行测试
```

---

## ⚠️ 项目当前限制

### 1. 环境限制
| 限制项 | 说明 |
|--------|------|
| Node.js 验证 | 本环境未安装 Node.js，未执行真实运行验证 |
| 数据库 | 使用 SQLite 文件数据库，未配置其他数据库 |
| 生产配置 | 仅为本地开发配置，未做生产环境优化 |

### 2. 功能限制
| 限制项 | 说明 |
|--------|------|
| 用户认证 | 未实现登录、权限管理 |
| 多仓库 | 仅支持单仓库，未实现多仓库管理 |
| 库存预警通知 | 未实现邮件/短信/钉钉等预警通知 |
| 报表导出 | 未实现 Excel/PDF 导出功能 |
| 数据备份 | 未实现自动备份机制 |
| 日志系统 | 仅简单 console.log，未实现结构化日志 |

### 3. 数据限制
| 限制项 | 说明 |
|--------|------|
| 示例数据 | 仅 5 个示例商品，无真实业务数据 |
| 日均销量 | 使用固定值，未实现基于历史数据的动态计算 |
| 供应商管理 | 仅作为商品字段，未实现独立供应商管理模块 |

### 4. 安全限制
| 限制项 | 说明 |
|--------|------|
| SQL 注入 | 使用参数化查询，基本防注入，但未做全面安全审计 |
| XSS 防护 | 前端未做全面 XSS 防护 |
| CSRF 防护 | 未实现 CSRF Token 机制 |
| HTTPS | 仅 HTTP，未配置 SSL/TLS |

---

## 快速开始

### 环境要求
- Node.js 16+
- npm

### 安装与运行

```bash
# 1. 后端
cd backend
npm install
npm start                    # 服务地址: http://localhost:3001

# 2. 运行测试 (另开终端)
cd backend
node test/api-test.js        # 必须通过此测试验收

# 3. 前端 (可选)
cd frontend
npm install
npm run dev                  # 访问地址: http://localhost:3000
```

### 验收命令
```bash
# 最终验收必须执行此命令
cd backend
node test/api-test.js
```

---

## 项目结构

```
warehouse_inventory_replenishment_system/
├── backend/
│   ├── database/
│   │   └── db.js                  # 数据库初始化
│   ├── routes/
│   │   ├── products.js            # 商品API
│   │   ├── replenishment.js       # 补货API
│   │   ├── inventory.js           # 库存API
│   │   └── purchaseOrders.js      # 采购单API
│   ├── services/
│   │   ├── inventoryService.js    # 库存服务 (含 purchaseArrival)
│   │   └── replenishmentService.js # 补货计算服务
│   ├── test/
│   │   └── api-test.js            # ✅ 严格测试脚本
│   ├── server.js                  # 服务入口
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Products.jsx
│   │   │   ├── Replenishment.jsx
│   │   │   ├── PurchaseOrders.jsx
│   │   │   └── InventoryChanges.jsx
│   │   └── services/
│   │       └── api.js
│   └── package.json
├── API-TEST-GUIDE.md              # ✅ 详细测试指南
└── README.md
```

---

## 技术栈

### 后端
- Node.js + Express.js
- SQLite (better-sqlite3)
- cors, body-parser, uuid

### 前端
- React 18 + Vite
- Ant Design 5
- React Router 6
- Axios + Day.js

---

## 许可证

MIT License

---

**📝 交付说明**:
- 代码已完成编写
- 测试脚本已准备就绪
- 关键 Bug 已修复 (`purchase_arrival`)
- **需用户在本地 Node 环境执行 `node test/api-test.js` 完成最终验收**

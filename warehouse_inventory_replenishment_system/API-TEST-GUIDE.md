# 仓库库存补货管理系统 API 测试指南

## 📋 测试前准备

### 1. 启动后端服务

```bash
cd backend
npm install
npm start
```

**预期输出**:
```
========================================
  仓库库存补货管理系统后端服务
========================================
  服务地址: http://localhost:3001
  API 地址: http://localhost:3001/api
  健康检查: http://localhost:3001/api/health
========================================
```

### 2. 运行自动化测试 (推荐)

```bash
# 另开一个终端
cd backend
node test/api-test.js
```

**测试脚本特性**:
- ✅ 严格断言模式，任何失败立即 `process.exit(1)`
- ✅ 详细打印每一步操作前后的状态
- ✅ 打印 `inventory_changes` 记录新增数量
- ✅ 验证每条记录的完整性

---

## 🔗 API 接口详细测试清单

### 测试链路 1: 健康检查

**验证点**: 服务是否正常运行

| 项目 | 值 |
|------|-----|
| 方法 | GET |
| URL | `http://localhost:3001/api/health` |
| 预期状态码 | 200 |
| Content-Type | application/json |

**请求**:
```bash
curl -X GET "http://localhost:3001/api/health" \
  -H "Content-Type: application/json"
```

**预期响应**:
```json
{
  "success": true,
  "message": "仓库库存补货管理系统API运行正常",
  "timestamp": "2026-05-02T..."
}
```

**关键字段验证**:
| 字段 | 预期值 | 说明 |
|------|--------|------|
| `success` | `true` | 必须为 true |
| `message` | 字符串 | 包含"运行正常" |
| `timestamp` | ISO日期字符串 | 非空 |

---

### 测试链路 2: 获取商品列表

**验证点**: 示例数据是否正确加载

| 项目 | 值 |
|------|-----|
| 方法 | GET |
| URL | `http://localhost:3001/api/products?page=1&pageSize=10` |
| 预期状态码 | 200 |

**请求**:
```bash
curl -X GET "http://localhost:3001/api/products?page=1&pageSize=10" \
  -H "Content-Type: application/json"
```

**预期响应**:
```json
{
  "success": true,
  "data": {
    "products": [
      {
        "id": 1,
        "sku": "PROD001",
        "name": "台式电脑主机",
        "category": "电子产品",
        "inventory": 50,
        "daily_sales": 5,
        "safety_stock": 30,
        "supplier": "科技有限公司",
        "purchase_cycle": 14,
        "unit": "台",
        "price": 3500
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 10,
      "total": 5,
      "totalPages": 1
    }
  }
}
```

**关键字段验证**:
| 字段 | 预期值 | 说明 |
|------|--------|------|
| `success` | `true` | 必须为 true |
| `data.products` | 数组 | 必须有 5 个商品 |
| `data.pagination.total` | `5` | 示例商品数量 |
| `products[0].sku` | `PROD001` | 第一个商品 SKU |
| `products[0].inventory` | `50` | 当前库存 |
| `products[0].daily_sales` | `5` | 日均销量 |
| `products[0].safety_stock` | `30` | 安全库存 |
| `products[0].purchase_cycle` | `14` | 采购周期(天) |

---

### 测试链路 3: 补货公式验证 (手动计算)

**验证点**: 补货计算逻辑是否正确

#### 示例数据 (PROD001):
| 字段 | 值 |
|------|-----|
| 当前库存 | 50 |
| 日均销量 | 5 |
| 安全库存 | 30 |
| 采购周期 | 14 |

#### 公式:
```
补货点 = 安全库存 + 日均销量 × 采购周期
     = 30 + 5 × 14
     = 30 + 70
     = 100

目标库存 = 安全库存 + 日均销量 × 采购周期 × 2
       = 30 + 5 × 14 × 2
       = 30 + 140
       = 170

建议补货量 = 目标库存 - 当前库存
         = 170 - 50
         = 120

是否需要补货: 当前库存(50) <= 补货点(100) → 是
```

#### API 验证:

| 项目 | 值 |
|------|-----|
| 方法 | GET |
| URL | `http://localhost:3001/api/replenishment/calculate/1` |
| 预期状态码 | 200 |

**请求**:
```bash
curl -X GET "http://localhost:3001/api/replenishment/calculate/1" \
  -H "Content-Type: application/json"
```

**预期响应关键字段**:
| 字段 | 预期值 | 说明 |
|------|--------|------|
| `success` | `true` | 必须为 true |
| `data.calculation.replenishmentPoint` | `100` | 补货点 |
| `data.calculation.targetInventory` | `170` | 目标库存 |
| `data.calculation.recommendedQuantity` | `120` | 建议补货量 |
| `data.calculation.needsReplenishment` | `true` | 需要补货 |

---

### 测试链路 4: 库存调整 (关键点验证)

**验证点**: 
1. `products.inventory` 是否更新
2. **`inventory_changes` 是否新增记录** (关键!)

#### 步骤 4.1: 获取调整前状态

| 项目 | 值 |
|------|-----|
| 方法 | GET |
| URL | `http://localhost:3001/api/products/1` |
| 预期状态码 | 200 |

**请求**:
```bash
curl -X GET "http://localhost:3001/api/products/1" \
  -H "Content-Type: application/json"
```

**记录**: `inventory` 字段值 (预期: 50)

#### 步骤 4.2: 获取调整前 inventory_changes 记录数

| 项目 | 值 |
|------|-----|
| 方法 | GET |
| URL | `http://localhost:3001/api/inventory/changes?productId=1&pageSize=1000` |
| 预期状态码 | 200 |

**请求**:
```bash
curl -X GET "http://localhost:3001/api/inventory/changes?productId=1&pageSize=1000" \
  -H "Content-Type: application/json"
```

**记录**: `data.changes.length` (调整前记录数)

#### 步骤 4.3: 执行库存调整

| 项目 | 值 |
|------|-----|
| 方法 | POST |
| URL | `http://localhost:3001/api/inventory/adjust` |
| 预期状态码 | 200 |
| Content-Type | application/json |

**请求**:
```bash
curl -X POST "http://localhost:3001/api/inventory/adjust" \
  -H "Content-Type: application/json" \
  -d '{
    "productId": 1,
    "newInventory": 100,
    "reason": "API测试-库存调整",
    "operator": "test"
  }'
```

**请求体字段说明**:
| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `productId` | number | 是 | 商品 ID |
| `newInventory` | number | 是 | 新的库存值 |
| `reason` | string | 否 | 调整原因 |
| `operator` | string | 否 | 操作人 |

**预期响应**:
```json
{
  "success": true,
  "message": "库存调整成功",
  "data": {
    "productId": 1,
    "previousInventory": 50,
    "newInventory": 100,
    "changeAmount": 50,
    "changeType": "adjustment",
    "timestamp": "2026-05-02T..."
  }
}
```

**关键字段验证**:
| 字段 | 预期值 | 说明 |
|------|--------|------|
| `success` | `true` | 必须为 true |
| `data.previousInventory` | `50` | 调整前库存 |
| `data.newInventory` | `100` | 调整后库存 |
| `data.changeAmount` | `50` | 变化量 |
| `data.changeType` | `"adjustment"` | 变更类型 |

#### 步骤 4.4: 验证 products 表已更新

| 项目 | 值 |
|------|-----|
| 方法 | GET |
| URL | `http://localhost:3001/api/products/1` |
| 预期状态码 | 200 |

**验证**: `inventory` 字段应为 `100` (不是 50!)

#### 步骤 4.5: 验证 inventory_changes 已新增记录 (关键!)

| 项目 | 值 |
|------|-----|
| 方法 | GET |
| URL | `http://localhost:3001/api/inventory/changes?productId=1&pageSize=1000` |
| 预期状态码 | 200 |

**验证点**:
1. `data.changes.length` > 调整前记录数
2. 最新记录的关键字段:

| 字段 | 预期值 | 说明 |
|------|--------|------|
| `change_type` | `"adjustment"` | 变更类型 |
| `quantity` | `50` | 变更数量 (正数) |
| `previous_inventory` | `50` | 变更前库存 |
| `new_inventory` | `100` | 变更后库存 |
| `reason` | 包含"库存调整" | 原因 |
| `operator` | `"test"` | 操作人 |
| `created_at` | 非空 | 时间戳 |

---

### 测试链路 5: 入库操作

**验证点**: 入库后 `inventory_changes` 记录 `change_type='inbound'`

| 项目 | 值 |
|------|-----|
| 方法 | POST |
| URL | `http://localhost:3001/api/inventory/inbound` |
| 预期状态码 | 200 |

**请求**:
```bash
curl -X POST "http://localhost:3001/api/inventory/inbound" \
  -H "Content-Type: application/json" \
  -d '{
    "productId": 1,
    "quantity": 20,
    "reason": "API测试-入库",
    "operator": "test"
  }'
```

**请求体字段**:
| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `productId` | number | 是 | 商品 ID |
| `quantity` | number | 是 | 入库数量 (>0) |
| `reason` | string | 否 | 原因 |
| `operator` | string | 否 | 操作人 |

**预期响应**:
```json
{
  "success": true,
  "message": "入库成功",
  "data": {
    "productId": 1,
    "previousInventory": 100,
    "newInventory": 120,
    "changeAmount": 20,
    "changeType": "inbound"
  }
}
```

**inventory_changes 验证**:
| 字段 | 预期值 |
|------|--------|
| `change_type` | `"inbound"` |
| `quantity` | `20` |
| `previous_inventory` | `100` |
| `new_inventory` | `120` |

---

### 测试链路 6: 出库操作

**验证点**: 出库后 `inventory_changes` 记录 `change_type='outbound'`

| 项目 | 值 |
|------|-----|
| 方法 | POST |
| URL | `http://localhost:3001/api/inventory/outbound` |
| 预期状态码 | 200 |

**请求**:
```bash
curl -X POST "http://localhost:3001/api/inventory/outbound" \
  -H "Content-Type: application/json" \
  -d '{
    "productId": 1,
    "quantity": 10,
    "reason": "API测试-出库",
    "operator": "test"
  }'
```

**预期响应**:
```json
{
  "success": true,
  "message": "出库成功",
  "data": {
    "productId": 1,
    "previousInventory": 120,
    "newInventory": 110,
    "changeAmount": -10,
    "changeType": "outbound"
  }
}
```

**inventory_changes 验证**:
| 字段 | 预期值 |
|------|--------|
| `change_type` | `"outbound"` |
| `quantity` | `-10` |
| `previous_inventory` | `120` |
| `new_inventory` | `110` |

---

### 测试链路 7: 采购单完整流程 (最关键!)

**验证点**:
1. 采购单状态流转: `pending` → `confirmed` → `delivered`
2. **收货时 `inventory_changes` 的 `change_type` 必须是 `purchase_arrival`** (不是 `inbound`!)

#### 步骤 7.1: 创建采购单

| 项目 | 值 |
|------|-----|
| 方法 | POST |
| URL | `http://localhost:3001/api/purchase-orders` |
| 预期状态码 | 201 |

**请求**:
```bash
curl -X POST "http://localhost:3001/api/purchase-orders" \
  -H "Content-Type: application/json" \
  -d '{
    "productId": 1,
    "quantity": 50,
    "supplier": "测试供应商",
    "unitPrice": 100
  }'
```

**请求体字段**:
| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `productId` | number | 是 | 商品 ID |
| `quantity` | number | 是 | 采购数量 |
| `supplier` | string | 否 | 供应商 |
| `unitPrice` | number | 否 | 单价 |

**预期响应**:
```json
{
  "success": true,
  "message": "采购单创建成功",
  "data": {
    "id": 1,
    "order_number": "POxxxxxxxxxx",
    "status": "pending",
    "quantity": 50,
    ...
  }
}
```

**关键字段验证**:
| 字段 | 预期值 | 说明 |
|------|--------|------|
| `success` | `true` | 必须为 true |
| `data.status` | `"pending"` | 初始状态 |
| `data.order_number` | 以 "PO" 开头 | 采购单号格式 |

**记录**: `data.id` (采购单 ID)

#### 步骤 7.2: 确认采购单

| 项目 | 值 |
|------|-----|
| 方法 | PUT |
| URL | `http://localhost:3001/api/purchase-orders/{orderId}/confirm` |
| 预期状态码 | 200 |

**请求** (替换 `{orderId}` 为实际 ID):
```bash
curl -X PUT "http://localhost:3001/api/purchase-orders/1/confirm" \
  -H "Content-Type: application/json" \
  -d '{
    "operator": "test"
  }'
```

**预期响应**:
```json
{
  "success": true,
  "message": "采购单确认成功",
  "data": {
    "id": 1,
    "status": "confirmed",
    ...
  }
}
```

**验证**: `data.status` = `"confirmed"`

#### 步骤 7.3: 采购单收货 (最关键的一步!)

**⚠️ 重要验证点**: 收货后 `inventory_changes` 的 `change_type` 必须是 `purchase_arrival`，**不是** `inbound`!

| 项目 | 值 |
|------|-----|
| 方法 | PUT |
| URL | `http://localhost:3001/api/purchase-orders/{orderId}/receive` |
| 预期状态码 | 200 |

**请求** (替换 `{orderId}` 为实际 ID):
```bash
curl -X PUT "http://localhost:3001/api/purchase-orders/1/receive" \
  -H "Content-Type: application/json" \
  -d '{
    "operator": "test"
  }'
```

**预期响应**:
```json
{
  "success": true,
  "message": "采购单收货成功，库存已更新",
  "data": {
    "order": {
      "id": 1,
      "status": "delivered",
      ...
    },
    "receivedQuantity": 50
  }
}
```

#### 步骤 7.4: 验证采购单状态

| 项目 | 值 |
|------|-----|
| 方法 | GET |
| URL | `http://localhost:3001/api/purchase-orders/{orderId}` |
| 预期状态码 | 200 |

**验证**: `data.status` = `"delivered"`

#### 步骤 7.5: 验证商品库存已更新

| 项目 | 值 |
|------|-----|
| 方法 | GET |
| URL | `http://localhost:3001/api/products/1` |
| 预期状态码 | 200 |

**验证**: `inventory` = 之前的库存 + 50 (采购数量)

#### 步骤 7.6: 验证 inventory_changes 记录 (最关键!)

| 项目 | 值 |
|------|-----|
| 方法 | GET |
| URL | `http://localhost:3001/api/inventory/changes?productId=1&pageSize=1000` |
| 预期状态码 | 200 |

**⚠️ 关键验证点 (必须满足)**:

| 字段 | 预期值 | 说明 |
|------|--------|------|
| `change_type` | `"purchase_arrival"` | **必须是这个值，不能是 `inbound`!** |
| `quantity` | `50` | 采购数量 (正数) |
| `previous_inventory` | 收货前库存 | |
| `new_inventory` | 收货后库存 | |
| `reason` | 包含"采购单到货" | |
| `reference_id` | 采购单号 | 关联采购单 |
| `operator` | `"test"` | 操作人 |

**❌ 错误值**: 如果 `change_type` 是 `"inbound"`，说明代码有 bug!

---

## 📊 完整测试链路总结

### 链路 1: 商品管理
```
获取商品列表 → 验证示例数据 → 补货公式验证
```

### 链路 2: 库存变更记录 (核心)
```
调整前: 获取 inventory_changes 记录数
    ↓
执行库存调整 (POST /inventory/adjust)
    ↓
验证: products.inventory 已更新
    ↓
验证: inventory_changes 记录数增加 +1
    ↓
验证: 记录的 change_type='adjustment'
    ↓
验证: previous_inventory + quantity = new_inventory
```

### 链路 3: 采购单流程 (最核心)
```
创建采购单 (POST /purchase-orders)
    ↓
验证: status='pending'
    ↓
确认采购单 (PUT /purchase-orders/:id/confirm)
    ↓
验证: status='confirmed'
    ↓
收货前: 获取 inventory_changes 记录数
    ↓
采购收货 (PUT /purchase-orders/:id/receive)
    ↓
验证: status='delivered'
    ↓
验证: products.inventory 已增加
    ↓
验证: inventory_changes 记录数增加 +1
    ↓
⚠️ 关键验证: change_type='purchase_arrival' (不是 inbound!)
    ↓
验证: reference_id=采购单号
```

---

## 🔍 变更类型对照表

| 操作 | change_type | 说明 |
|------|-------------|------|
| 手动入库 | `inbound` | POST /inventory/inbound |
| 手动出库 | `outbound` | POST /inventory/outbound |
| 库存调整 | `adjustment` | POST /inventory/adjust |
| 采购到货 | `purchase_arrival` | PUT /purchase-orders/:id/receive ⚠️ |
| 退货入库 | `return` | 预留 |
| 报损出库 | `damage` | 预留 |

---

## ❌ 常见问题排查

### 问题 1: 采购到货后 change_type 是 inbound 而不是 purchase_arrival

**可能原因**:
- `purchaseOrders.js` 调用了 `inventoryService.inbound()` 而不是 `purchaseArrival()`

**检查代码** (`backend/routes/purchaseOrders.js` ~ 第200行):
```javascript
// ❌ 错误写法
inventoryService.inbound(...)

// ✅ 正确写法
inventoryService.purchaseArrival(...)
```

### 问题 2: inventory_changes 没有记录

**可能原因**:
- 没有使用事务
- 事务没有提交

**检查代码** (`backend/services/inventoryService.js`):
```javascript
// 必须使用 db.transaction() 包装
const transaction = db.transaction(() => {
  // 更新 products
  db.prepare('UPDATE products ...').run(...)
  // 插入 inventory_changes
  db.prepare('INSERT INTO inventory_changes ...').run(...)
});

transaction(); // 必须调用!
```

### 问题 3: 测试脚本无法连接

**检查**:
1. 后端服务是否已启动: `curl http://localhost:3001/api/health`
2. 端口是否正确: 后端端口应为 3001
3. Node.js 是否已安装: `node --version`

---

## 📝 测试结果记录模板

```
测试日期: _______________
测试环境: _______________

✅ 测试 1: 健康检查
   状态码: 200
   success: true

✅ 测试 2: 商品列表
   商品数量: 5
   第一个商品 inventory: 50

✅ 测试 3: 补货公式验证
   补货点: 100
   建议补货量: 120

✅ 测试 4: 库存调整
   调整前库存: 50
   调整后库存: 100
   inventory_changes 新增记录数: 1
   change_type: adjustment ✅

✅ 测试 5: 入库
   change_type: inbound ✅

✅ 测试 6: 出库
   change_type: outbound ✅

✅ 测试 7: 采购单流程
   创建状态: pending
   确认状态: confirmed
   收货状态: delivered
   ⚠️ inventory_changes.change_type: purchase_arrival ✅ (不是 inbound!)
   reference_id: 已记录

总测试数: ____
通过: ____
失败: ____
```

---

## 🎯 关键验证点清单 (必须全部通过)

- [ ] 健康检查返回 `success: true`
- [ ] 商品列表有 5 个示例商品
- [ ] 补货公式计算正确 (手动计算验证)
- [ ] 库存调整后 `products.inventory` 已更新
- [ ] 库存调整后 `inventory_changes` 新增 1 条记录
- [ ] 库存调整记录的 `change_type = 'adjustment'`
- [ ] 入库记录的 `change_type = 'inbound'`
- [ ] 出库记录的 `change_type = 'outbound'`
- [ ] 采购单创建后 `status = 'pending'`
- [ ] 采购单确认后 `status = 'confirmed'`
- [ ] 采购单收货后 `status = 'delivered'`
- [ ] **采购收货记录的 `change_type = 'purchase_arrival'` (关键!)**
- [ ] 采购收货记录的 `reference_id` = 采购单号
- [ ] 每条 `inventory_changes` 记录都有 `previous_inventory` 和 `new_inventory`
- [ ] `new_inventory = previous_inventory + quantity` (数学验证)

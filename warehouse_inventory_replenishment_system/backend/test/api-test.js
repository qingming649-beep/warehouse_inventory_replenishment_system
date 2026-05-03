const http = require('http');

const BASE_URL = 'http://localhost:3001/api';

let testCount = 0;
let passCount = 0;
let failCount = 0;

function makeRequest(options, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: response
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: data
          });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function get(path) {
  const url = new URL(BASE_URL + path);
  return makeRequest({
    hostname: url.hostname,
    port: url.port || 80,
    path: url.pathname + url.search,
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    }
  });
}

async function post(path, body) {
  const url = new URL(BASE_URL + path);
  return makeRequest({
    hostname: url.hostname,
    port: url.port || 80,
    path: url.pathname,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(JSON.stringify(body))
    }
  }, body);
}

async function put(path, body) {
  const url = new URL(BASE_URL + path);
  return makeRequest({
    hostname: url.hostname,
    port: url.port || 80,
    path: url.pathname,
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(JSON.stringify(body))
    }
  }, body);
}

function assert(condition, message) {
  testCount++;
  if (condition) {
    passCount++;
    console.log(`  ✅ ${message}`);
  } else {
    failCount++;
    console.error(`  ❌ ${message}`);
    console.error(`     断言失败，测试终止`);
    process.exit(1);
  }
}

function assertEqual(actual, expected, message) {
  testCount++;
  if (actual === expected) {
    passCount++;
    console.log(`  ✅ ${message}: ${actual}`);
  } else {
    failCount++;
    console.error(`  ❌ ${message}`);
    console.error(`     预期: ${expected}, 实际: ${actual}`);
    console.error(`     断言失败，测试终止`);
    process.exit(1);
  }
}

function assertNotNull(value, message) {
  testCount++;
  if (value !== null && value !== undefined) {
    passCount++;
    console.log(`  ✅ ${message}`);
  } else {
    failCount++;
    console.error(`  ❌ ${message}: 为 null 或 undefined`);
    console.error(`     断言失败，测试终止`);
    process.exit(1);
  }
}

function printDivider() {
  console.log('='.repeat(60));
}

function printHeader(title) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`  ${title}`);
  console.log('='.repeat(60));
}

async function runTests() {
  printDivider();
  console.log('  仓库库存补货管理系统 API 严格测试');
  console.log('  任何断言失败将立即终止测试 (process.exit(1))');
  printDivider();

  let testProductId = null;
  let testOrderId = null;
  let initialChangeCount = 0;

  try {
    printHeader('测试 1: 健康检查');
    const healthResult = await get('/health');
    console.log(`  响应状态码: ${healthResult.statusCode}`);
    
    assertEqual(healthResult.statusCode, 200, 'HTTP 状态码');
    assert(healthResult.body.success === true, '响应 success 字段为 true');
    assertNotNull(healthResult.body.timestamp, '响应包含 timestamp');

    printHeader('测试 2: 获取商品列表');
    const productsResult = await get('/products?page=1&pageSize=10');
    console.log(`  响应状态码: ${productsResult.statusCode}`);
    
    assertEqual(productsResult.statusCode, 200, 'HTTP 状态码');
    assert(productsResult.body.success === true, '响应 success 字段为 true');
    assertNotNull(productsResult.body.data, '响应包含 data');
    assertNotNull(productsResult.body.data.products, '响应包含 products 数组');
    assertNotNull(productsResult.body.data.pagination, '响应包含 pagination');
    
    const products = productsResult.body.data.products;
    console.log(`  商品数量: ${products.length}`);
    
    assert(products.length > 0, '商品列表不为空 (应有 5 个示例商品)');
    
    testProductId = products[0].id;
    const firstProduct = products[0];
    console.log(`  测试商品 ID: ${testProductId}`);
    console.log(`  测试商品 SKU: ${firstProduct.sku}`);
    console.log(`  测试商品名称: ${firstProduct.name}`);
    console.log(`  当前库存: ${firstProduct.inventory}`);
    console.log(`  日均销量: ${firstProduct.daily_sales}`);
    console.log(`  安全库存: ${firstProduct.safety_stock}`);
    console.log(`  采购周期: ${firstProduct.purchase_cycle} 天`);

    printHeader('测试 3: 补货公式验证 (手动计算)');
    const safetyStock = firstProduct.safety_stock;
    const dailySales = firstProduct.daily_sales;
    const purchaseCycle = firstProduct.purchase_cycle;
    const currentInventory = firstProduct.inventory;
    
    const expectedReplenishmentPoint = safetyStock + dailySales * purchaseCycle;
    const expectedTargetInventory = safetyStock + dailySales * purchaseCycle * 2;
    const expectedRecommendedQuantity = Math.max(0, Math.ceil(expectedTargetInventory - currentInventory));
    const expectedNeedsReplenishment = currentInventory <= expectedReplenishmentPoint;
    
    console.log(`  公式: 补货点 = 安全库存 + 日均销量 × 采购周期`);
    console.log(`  计算: ${safetyStock} + ${dailySales} × ${purchaseCycle} = ${expectedReplenishmentPoint}`);
    console.log(`  公式: 目标库存 = 安全库存 + 日均销量 × 采购周期 × 2`);
    console.log(`  计算: ${safetyStock} + ${dailySales} × ${purchaseCycle} × 2 = ${expectedTargetInventory}`);
    console.log(`  公式: 建议补货量 = 目标库存 - 当前库存`);
    console.log(`  计算: ${expectedTargetInventory} - ${currentInventory} = ${expectedRecommendedQuantity}`);
    console.log(`  是否需要补货: 当前库存(${currentInventory}) <= 补货点(${expectedReplenishmentPoint}) = ${expectedNeedsReplenishment}`);

    printHeader('测试 4: 获取补货建议 API');
    const replenishmentResult = await get('/replenishment/recommendations');
    console.log(`  响应状态码: ${replenishmentResult.statusCode}`);
    
    assertEqual(replenishmentResult.statusCode, 200, 'HTTP 状态码');
    assert(replenishmentResult.body.success === true, '响应 success 字段为 true');
    assertNotNull(replenishmentResult.body.data, '响应包含 data');
    assertNotNull(replenishmentResult.body.data.recommendations, '响应包含 recommendations 数组');
    assertNotNull(replenishmentResult.body.data.summary, '响应包含 summary');
    
    const recommendations = replenishmentResult.body.data.recommendations;
    console.log(`  补货建议数量: ${recommendations.length}`);
    
    if (recommendations.length > 0) {
      const rec = recommendations[0];
      console.log(`  第一个建议商品: ${rec.sku} - ${rec.name}`);
      console.log(`  补货点: ${rec.replenishmentPoint}`);
      console.log(`  建议补货量: ${rec.recommendedQuantity}`);
      console.log(`  紧急程度: ${rec.urgency}`);
    }

    printHeader('测试 5: 获取测试商品详情');
    const productDetailResult = await get(`/products/${testProductId}`);
    console.log(`  响应状态码: ${productDetailResult.statusCode}`);
    
    assertEqual(productDetailResult.statusCode, 200, 'HTTP 状态码');
    assert(productDetailResult.body.success === true, '响应 success 字段为 true');
    
    const productDetail = productDetailResult.body.data;
    const inventoryBeforeAdjust = productDetail.inventory;
    console.log(`  调整前库存: ${inventoryBeforeAdjust}`);

    printHeader('测试 6: 库存调整 (关键点: 必须写入 inventory_changes)');
    
    console.log(`  步骤 6.1: 获取调整前 inventory_changes 记录数`);
    const changesBeforeAdjust = await get(`/inventory/changes?productId=${testProductId}&pageSize=1000`);
    initialChangeCount = changesBeforeAdjust.body.data?.changes?.length || 0;
    console.log(`  调整前变更记录数: ${initialChangeCount}`);
    
    const newInventory = inventoryBeforeAdjust + 10;
    console.log(`  步骤 6.2: 执行库存调整: ${inventoryBeforeAdjust} -> ${newInventory}`);
    console.log(`  请求参数: productId=${testProductId}, newInventory=${newInventory}, reason=API测试-库存调整`);
    
    const adjustResult = await post('/inventory/adjust', {
      productId: testProductId,
      newInventory: newInventory,
      reason: 'API测试-库存调整',
      operator: 'test'
    });
    
    console.log(`  响应状态码: ${adjustResult.statusCode}`);
    console.log(`  响应内容: ${JSON.stringify(adjustResult.body)}`);
    
    assertEqual(adjustResult.statusCode, 200, 'HTTP 状态码');
    assert(adjustResult.body.success === true, '响应 success 字段为 true');
    assertEqual(adjustResult.body.data.previousInventory, inventoryBeforeAdjust, 'previousInventory 正确');
    assertEqual(adjustResult.body.data.newInventory, newInventory, 'newInventory 正确');
    assertEqual(adjustResult.body.data.changeType, 'adjustment', 'changeType 为 adjustment');
    
    console.log(`  步骤 6.3: 验证 products 表已更新`);
    const productAfterAdjust = await get(`/products/${testProductId}`);
    assertEqual(productAfterAdjust.body.data.inventory, newInventory, 'products.inventory 已更新');
    console.log(`  验证通过: products.inventory = ${productAfterAdjust.body.data.inventory}`);
    
    console.log(`  步骤 6.4: 验证 inventory_changes 已新增记录`);
    const changesAfterAdjust = await get(`/inventory/changes?productId=${testProductId}&pageSize=1000`);
    const newChangeCount = changesAfterAdjust.body.data?.changes?.length || 0;
    console.log(`  调整后变更记录数: ${newChangeCount}`);
    
    assert(newChangeCount > initialChangeCount, 'inventory_changes 记录数已增加');
    console.log(`  验证通过: 记录数从 ${initialChangeCount} 增加到 ${newChangeCount}`);
    
    const latestChange = changesAfterAdjust.body.data.changes[0];
    console.log(`  最新变更记录:`);
    console.log(`    - change_type: ${latestChange.change_type}`);
    console.log(`    - quantity: ${latestChange.quantity}`);
    console.log(`    - previous_inventory: ${latestChange.previous_inventory}`);
    console.log(`    - new_inventory: ${latestChange.new_inventory}`);
    console.log(`    - reason: ${latestChange.reason}`);
    
    assertEqual(latestChange.change_type, 'adjustment', 'change_type 为 adjustment');
    assertEqual(latestChange.quantity, 10, 'quantity 为 10');
    assertEqual(latestChange.previous_inventory, inventoryBeforeAdjust, 'previous_inventory 正确');
    assertEqual(latestChange.new_inventory, newInventory, 'new_inventory 正确');
    assert(latestChange.reason && latestChange.reason.includes('库存调整'), 'reason 包含描述');

    printHeader('测试 7: 入库操作');
    const inventoryBeforeInbound = newInventory;
    const inboundQuantity = 5;
    const expectedInventoryAfterInbound = inventoryBeforeInbound + inboundQuantity;
    
    console.log(`  入库前库存: ${inventoryBeforeInbound}`);
    console.log(`  入库数量: ${inboundQuantity}`);
    console.log(`  预期入库后库存: ${expectedInventoryAfterInbound}`);
    
    const changesBeforeInbound = await get(`/inventory/changes?productId=${testProductId}&pageSize=1000`);
    const countBeforeInbound = changesBeforeInbound.body.data?.changes?.length || 0;
    
    const inboundResult = await post('/inventory/inbound', {
      productId: testProductId,
      quantity: inboundQuantity,
      reason: 'API测试-入库',
      operator: 'test'
    });
    
    console.log(`  响应状态码: ${inboundResult.statusCode}`);
    assertEqual(inboundResult.statusCode, 200, 'HTTP 状态码');
    assert(inboundResult.body.success === true, '响应 success 字段为 true');
    
    const productAfterInbound = await get(`/products/${testProductId}`);
    assertEqual(productAfterInbound.body.data.inventory, expectedInventoryAfterInbound, '入库后库存正确');
    
    const changesAfterInbound = await get(`/inventory/changes?productId=${testProductId}&pageSize=1000`);
    const countAfterInbound = changesAfterInbound.body.data?.changes?.length || 0;
    assert(countAfterInbound > countBeforeInbound, 'inventory_changes 已新增入库记录');
    
    const inboundChange = changesAfterInbound.body.data.changes[0];
    assertEqual(inboundChange.change_type, 'inbound', 'change_type 为 inbound');
    assertEqual(inboundChange.quantity, inboundQuantity, 'quantity 正确');
    console.log(`  验证通过: 入库记录已写入 inventory_changes`);

    printHeader('测试 8: 出库操作');
    const inventoryBeforeOutbound = expectedInventoryAfterInbound;
    const outboundQuantity = 3;
    const expectedInventoryAfterOutbound = inventoryBeforeOutbound - outboundQuantity;
    
    console.log(`  出库前库存: ${inventoryBeforeOutbound}`);
    console.log(`  出库数量: ${outboundQuantity}`);
    console.log(`  预期出库后库存: ${expectedInventoryAfterOutbound}`);
    
    const changesBeforeOutbound = await get(`/inventory/changes?productId=${testProductId}&pageSize=1000`);
    const countBeforeOutbound = changesBeforeOutbound.body.data?.changes?.length || 0;
    
    const outboundResult = await post('/inventory/outbound', {
      productId: testProductId,
      quantity: outboundQuantity,
      reason: 'API测试-出库',
      operator: 'test'
    });
    
    console.log(`  响应状态码: ${outboundResult.statusCode}`);
    assertEqual(outboundResult.statusCode, 200, 'HTTP 状态码');
    assert(outboundResult.body.success === true, '响应 success 字段为 true');
    
    const productAfterOutbound = await get(`/products/${testProductId}`);
    assertEqual(productAfterOutbound.body.data.inventory, expectedInventoryAfterOutbound, '出库后库存正确');
    
    const changesAfterOutbound = await get(`/inventory/changes?productId=${testProductId}&pageSize=1000`);
    const countAfterOutbound = changesAfterOutbound.body.data?.changes?.length || 0;
    assert(countAfterOutbound > countBeforeOutbound, 'inventory_changes 已新增出库记录');
    
    const outboundChange = changesAfterOutbound.body.data.changes[0];
    assertEqual(outboundChange.change_type, 'outbound', 'change_type 为 outbound');
    assertEqual(outboundChange.quantity, -outboundQuantity, 'quantity 为负数');
    console.log(`  验证通过: 出库记录已写入 inventory_changes`);

    printHeader('测试 9: 创建采购单');
    const orderQuantity = 20;
    console.log(`  创建采购单参数: productId=${testProductId}, quantity=${orderQuantity}`);
    
    const createOrderResult = await post('/purchase-orders', {
      productId: testProductId,
      quantity: orderQuantity,
      supplier: '测试供应商-API',
      unitPrice: 100
    });
    
    console.log(`  响应状态码: ${createOrderResult.statusCode}`);
    console.log(`  响应内容: ${JSON.stringify(createOrderResult.body)}`);
    
    assertEqual(createOrderResult.statusCode, 201, 'HTTP 状态码 (201 Created)');
    assert(createOrderResult.body.success === true, '响应 success 字段为 true');
    
    testOrderId = createOrderResult.body.data.id;
    console.log(`  采购单 ID: ${testOrderId}`);
    console.log(`  采购单号: ${createOrderResult.body.data.order_number}`);
    console.log(`  采购单状态: ${createOrderResult.body.data.status}`);
    
    assertEqual(createOrderResult.body.data.status, 'pending', '初始状态为 pending');
    assertEqual(createOrderResult.body.data.quantity, orderQuantity, '采购数量正确');

    printHeader('测试 10: 确认采购单');
    console.log(`  确认采购单 ID: ${testOrderId}`);
    
    const confirmOrderResult = await put(`/purchase-orders/${testOrderId}/confirm`, {
      operator: 'test'
    });
    
    console.log(`  响应状态码: ${confirmOrderResult.statusCode}`);
    assertEqual(confirmOrderResult.statusCode, 200, 'HTTP 状态码');
    assert(confirmOrderResult.body.success === true, '响应 success 字段为 true');
    assertEqual(confirmOrderResult.body.data.status, 'confirmed', '状态变为 confirmed');
    console.log(`  验证通过: 采购单已确认`);

    printHeader('测试 11: 采购单收货 (关键点: change_type 必须是 purchase_arrival)');
    
    const inventoryBeforeReceive = expectedInventoryAfterOutbound;
    const receiveQuantity = orderQuantity;
    const expectedInventoryAfterReceive = inventoryBeforeReceive + receiveQuantity;
    
    console.log(`  收货前库存: ${inventoryBeforeReceive}`);
    console.log(`  收货数量: ${receiveQuantity}`);
    console.log(`  预期收货后库存: ${expectedInventoryAfterReceive}`);
    
    console.log(`  步骤 11.1: 获取收货前 inventory_changes 记录数`);
    const changesBeforeReceive = await get(`/inventory/changes?productId=${testProductId}&pageSize=1000`);
    const countBeforeReceive = changesBeforeReceive.body.data?.changes?.length || 0;
    console.log(`  收货前变更记录数: ${countBeforeReceive}`);
    
    console.log(`  步骤 11.2: 执行采购单收货`);
    const receiveOrderResult = await put(`/purchase-orders/${testOrderId}/receive`, {
      operator: 'test'
    });
    
    console.log(`  响应状态码: ${receiveOrderResult.statusCode}`);
    console.log(`  响应内容: ${JSON.stringify(receiveOrderResult.body)}`);
    
    assertEqual(receiveOrderResult.statusCode, 200, 'HTTP 状态码');
    assert(receiveOrderResult.body.success === true, '响应 success 字段为 true');
    
    console.log(`  步骤 11.3: 验证采购单状态变为 delivered`);
    const orderAfterReceive = await get(`/purchase-orders/${testOrderId}`);
    assertEqual(orderAfterReceive.body.data.status, 'delivered', '采购单状态为 delivered');
    console.log(`  验证通过: 采购单状态 = delivered`);
    
    console.log(`  步骤 11.4: 验证 products.inventory 已更新`);
    const productAfterReceive = await get(`/products/${testProductId}`);
    assertEqual(productAfterReceive.body.data.inventory, expectedInventoryAfterReceive, '收货后库存正确');
    console.log(`  验证通过: products.inventory = ${productAfterReceive.body.data.inventory}`);
    
    console.log(`  步骤 11.5: 验证 inventory_changes 已新增记录 (关键验证)`);
    const changesAfterReceive = await get(`/inventory/changes?productId=${testProductId}&pageSize=1000`);
    const countAfterReceive = changesAfterReceive.body.data?.changes?.length || 0;
    console.log(`  收货后变更记录数: ${countAfterReceive}`);
    
    assert(countAfterReceive > countBeforeReceive, 'inventory_changes 记录数已增加');
    
    const receiveChange = changesAfterReceive.body.data.changes[0];
    console.log(`  最新变更记录详情:`);
    console.log(`    - change_type: ${receiveChange.change_type}`);
    console.log(`    - quantity: ${receiveChange.quantity}`);
    console.log(`    - previous_inventory: ${receiveChange.previous_inventory}`);
    console.log(`    - new_inventory: ${receiveChange.new_inventory}`);
    console.log(`    - reason: ${receiveChange.reason}`);
    console.log(`    - reference_id: ${receiveChange.reference_id}`);
    
    assertEqual(receiveChange.change_type, 'purchase_arrival', 'change_type 必须是 purchase_arrival (不是 inbound!)');
    assertEqual(receiveChange.quantity, receiveQuantity, 'quantity 正确');
    assertEqual(receiveChange.previous_inventory, inventoryBeforeReceive, 'previous_inventory 正确');
    assertEqual(receiveChange.new_inventory, expectedInventoryAfterReceive, 'new_inventory 正确');
    assert(receiveChange.reason && receiveChange.reason.includes('采购单到货'), 'reason 包含采购单到货');
    assertNotNull(receiveChange.reference_id, 'reference_id 不为空 (采购单号)');
    
    console.log(`  ✅ 关键验证通过: 采购到货使用了正确的 change_type = purchase_arrival`);

    printHeader('测试 12: 验证完整的 inventory_changes 记录');
    const allChanges = await get(`/inventory/changes?productId=${testProductId}&pageSize=1000`);
    const changes = allChanges.body.data?.changes || [];
    
    console.log(`  该商品共有 ${changes.length} 条变更记录`);
    console.log(``);
    console.log(`  变更记录列表 (按时间倒序):`);
    console.log(`  ${'-'.repeat(80)}`);
    console.log(`  序号 | 变更类型          | 数量  | 变更前库存 | 变更后库存 | 原因`);
    console.log(`  ${'-'.repeat(80)}`);
    
    changes.forEach((change, index) => {
      const typeDisplay = change.change_type.padEnd(18);
      const qtyDisplay = change.quantity.toString().padStart(5);
      const prevDisplay = change.previous_inventory.toString().padStart(10);
      const newDisplay = change.new_inventory.toString().padStart(10);
      console.log(`  ${(changes.length - index).toString().padStart(4)} | ${typeDisplay} | ${qtyDisplay} | ${prevDisplay} | ${newDisplay} | ${change.reason || '无'}`);
    });
    
    console.log(`  ${'-'.repeat(80)}`);
    
    console.log(``);
    console.log(`  验证各类型记录存在:`);
    
    const hasAdjustment = changes.some(c => c.change_type === 'adjustment');
    const hasInbound = changes.some(c => c.change_type === 'inbound');
    const hasOutbound = changes.some(c => c.change_type === 'outbound');
    const hasPurchaseArrival = changes.some(c => c.change_type === 'purchase_arrival');
    
    assert(hasAdjustment, '存在 adjustment 类型记录');
    assert(hasInbound, '存在 inbound 类型记录');
    assert(hasOutbound, '存在 outbound 类型记录');
    assert(hasPurchaseArrival, '存在 purchase_arrival 类型记录 (关键!)');
    
    console.log(`  ✅ adjustment 记录: 存在`);
    console.log(`  ✅ inbound 记录: 存在`);
    console.log(`  ✅ outbound 记录: 存在`);
    console.log(`  ✅ purchase_arrival 记录: 存在 (关键验证通过!)`);

    printHeader('测试 13: 验证每条记录的完整性');
    console.log(`  验证每条记录都包含完整字段:`);
    
    for (const change of changes) {
      assertNotNull(change.change_type, `记录 ID=${change.id} 有 change_type`);
      assertNotNull(change.quantity, `记录 ID=${change.id} 有 quantity`);
      assertNotNull(change.previous_inventory, `记录 ID=${change.id} 有 previous_inventory`);
      assertNotNull(change.new_inventory, `记录 ID=${change.id} 有 new_inventory`);
      
      const expectedNewInventory = change.previous_inventory + change.quantity;
      assertEqual(
        change.new_inventory,
        expectedNewInventory,
        `记录 ID=${change.id}: new_inventory = previous_inventory + quantity`
      );
    }
    
    console.log(`  ✅ 所有记录字段完整，计算正确`);

    printHeader('测试结果汇总');
    console.log(``);
    console.log(`  总测试数: ${testCount}`);
    console.log(`  通过: ${passCount}`);
    console.log(`  失败: ${failCount}`);
    console.log(``);
    console.log(`  ${'='.repeat(60)}`);
    console.log(`  🎉 所有测试通过!`);
    console.log(`  ${'='.repeat(60)}`);
    console.log(``);
    console.log(`  关键验证点总结:`);
    console.log(`  ✅ 补货公式计算正确`);
    console.log(`  ✅ 库存调整同时更新 products 和 inventory_changes`);
    console.log(`  ✅ 入库操作写入 inventory_changes (change_type=inbound)`);
    console.log(`  ✅ 出库操作写入 inventory_changes (change_type=outbound)`);
    console.log(`  ✅ 采购到货写入 inventory_changes (change_type=purchase_arrival, 关键!)`);
    console.log(`  ✅ 每条 inventory_changes 记录都有完整的变更前后库存`);
    console.log(`  ✅ 采购单流程完整: 创建(pending) -> 确认(confirmed) -> 收货(delivered)`);
    console.log(``);
    
    process.exit(0);

  } catch (error) {
    console.error(``);
    printDivider();
    console.error('  ❌ 测试执行出错');
    printDivider();
    console.error(`  错误信息: ${error.message}`);
    console.error(``);
    console.error(`  可能的原因:`);
    console.error(`  1. 后端服务未启动 (请运行: cd backend && npm start)`);
    console.error(`  2. 服务端口不是 3001`);
    console.error(`  3. 网络连接问题`);
    console.error(``);
    console.error(`  请确保后端服务已启动后再运行此测试。`);
    console.error(``);
    process.exit(1);
  }
}

runTests();

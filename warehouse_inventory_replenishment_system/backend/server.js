const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const productsRouter = require('./routes/products');
const replenishmentRouter = require('./routes/replenishment');
const inventoryRouter = require('./routes/inventory');
const purchaseOrdersRouter = require('./routes/purchaseOrders');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

app.use('/api/products', productsRouter);
app.use('/api/replenishment', replenishmentRouter);
app.use('/api/inventory', inventoryRouter);
app.use('/api/purchase-orders', purchaseOrdersRouter);

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: '仓库库存补货管理系统API运行正常',
    timestamp: new Date().toISOString()
  });
});

app.get('/api/stats/dashboard', (req, res) => {
  try {
    const db = require('./database/db');
    
    const productStats = db.prepare(`
      SELECT 
        COUNT(*) as total_products,
        SUM(inventory) as total_inventory,
        SUM(CASE WHEN inventory <= safety_stock THEN 1 ELSE 0 END) as below_safety_stock
      FROM products
    `).get();

    const orderStats = db.prepare(`
      SELECT 
        COUNT(*) as total_orders,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_orders,
        SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed_orders,
        SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered_orders
      FROM purchase_orders
    `).get();

    const recentChanges = db.prepare(`
      SELECT ic.*, p.sku, p.name as product_name
      FROM inventory_changes ic
      LEFT JOIN products p ON ic.product_id = p.id
      ORDER BY ic.created_at DESC
      LIMIT 10
    `).all();

    const lowStockProducts = db.prepare(`
      SELECT *
      FROM products
      WHERE inventory <= safety_stock
      ORDER BY inventory ASC
      LIMIT 10
    `).all();

    res.json({
      success: true,
      data: {
        productStats,
        orderStats,
        recentChanges,
        lowStockProducts
      }
    });
  } catch (error) {
    console.error('获取仪表板统计失败:', error);
    res.status(500).json({ success: false, message: '获取仪表板统计失败' });
  }
});

app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  res.status(500).json({
    success: false,
    message: '服务器内部错误',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: '请求的资源不存在'
  });
});

app.listen(PORT, () => {
  console.log(`========================================`);
  console.log(`  仓库库存补货管理系统后端服务`);
  console.log(`========================================`);
  console.log(`  服务地址: http://localhost:${PORT}`);
  console.log(`  API 地址: http://localhost:${PORT}/api`);
  console.log(`  健康检查: http://localhost:${PORT}/api/health`);
  console.log(`========================================`);
  console.log(`  服务已启动，按 Ctrl+C 停止服务`);
  console.log(`========================================`);
});

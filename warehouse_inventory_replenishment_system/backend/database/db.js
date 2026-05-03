const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'data', 'inventory.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');

const initDatabase = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT,
      inventory INTEGER DEFAULT 0,
      daily_sales REAL DEFAULT 0,
      safety_stock INTEGER DEFAULT 0,
      supplier TEXT,
      purchase_cycle INTEGER DEFAULT 7,
      unit TEXT,
      price REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS inventory_changes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      change_type TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      previous_inventory INTEGER NOT NULL,
      new_inventory INTEGER NOT NULL,
      reason TEXT,
      operator TEXT DEFAULT 'system',
      reference_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      product_id INTEGER NOT NULL,
      supplier TEXT,
      quantity INTEGER NOT NULL,
      unit_price REAL,
      total_amount REAL,
      status TEXT DEFAULT 'pending',
      expected_arrival_date DATE,
      actual_arrival_date DATE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
    CREATE INDEX IF NOT EXISTS idx_inventory_changes_product ON inventory_changes(product_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_changes_created ON inventory_changes(created_at);
    CREATE INDEX IF NOT EXISTS idx_purchase_orders_product ON purchase_orders(product_id);
    CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON purchase_orders(status);
  `);

  const productCount = db.prepare('SELECT COUNT(*) as count FROM products').get().count;
  
  if (productCount === 0) {
    const sampleProducts = [
      {
        sku: 'PROD001',
        name: '台式电脑主机',
        category: '电子产品',
        inventory: 50,
        daily_sales: 5,
        safety_stock: 30,
        supplier: '科技有限公司',
        purchase_cycle: 14,
        unit: '台',
        price: 3500
      },
      {
        sku: 'PROD002',
        name: '液晶显示器',
        category: '电子产品',
        inventory: 20,
        daily_sales: 3,
        safety_stock: 20,
        supplier: '显示设备厂',
        purchase_cycle: 7,
        unit: '台',
        price: 1200
      },
      {
        sku: 'PROD003',
        name: '机械键盘',
        category: '配件',
        inventory: 15,
        daily_sales: 8,
        safety_stock: 40,
        supplier: '外设科技',
        purchase_cycle: 10,
        unit: '个',
        price: 350
      },
      {
        sku: 'PROD004',
        name: '无线鼠标',
        category: '配件',
        inventory: 8,
        daily_sales: 6,
        safety_stock: 30,
        supplier: '外设科技',
        purchase_cycle: 10,
        unit: '个',
        price: 150
      },
      {
        sku: 'PROD005',
        name: '笔记本电脑',
        category: '电子产品',
        inventory: 30,
        daily_sales: 2,
        safety_stock: 15,
        supplier: '笔记本厂商',
        purchase_cycle: 21,
        unit: '台',
        price: 5000
      }
    ];

    const insertProduct = db.prepare(`
      INSERT INTO products (sku, name, category, inventory, daily_sales, safety_stock, supplier, purchase_cycle, unit, price)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    sampleProducts.forEach(product => {
      insertProduct.run(
        product.sku,
        product.name,
        product.category,
        product.inventory,
        product.daily_sales,
        product.safety_stock,
        product.supplier,
        product.purchase_cycle,
        product.unit,
        product.price
      );
    });

    console.log('示例数据已插入');
  }
};

initDatabase();

module.exports = db;

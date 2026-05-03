const express = require('express');
const router = express.Router();
const db = require('../database/db');

router.get('/', (req, res) => {
  try {
    const { page = 1, pageSize = 20, search, category } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    
    let query = 'SELECT * FROM products WHERE 1=1';
    const params = [];

    if (search) {
      query += ' AND (sku LIKE ? OR name LIKE ? OR supplier LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }

    const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as total');
    const total = db.prepare(countQuery).get(...params).total;

    query += ' ORDER BY updated_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(pageSize), offset);

    const products = db.prepare(query).all(...params);

    res.json({
      success: true,
      data: {
        products,
        pagination: {
          page: parseInt(page),
          pageSize: parseInt(pageSize),
          total,
          totalPages: Math.ceil(total / parseInt(pageSize))
        }
      }
    });
  } catch (error) {
    console.error('获取商品列表失败:', error);
    res.status(500).json({ success: false, message: '获取商品列表失败' });
  }
});

router.get('/:id', (req, res) => {
  try {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    
    if (!product) {
      return res.status(404).json({ success: false, message: '商品不存在' });
    }

    res.json({ success: true, data: product });
  } catch (error) {
    console.error('获取商品详情失败:', error);
    res.status(500).json({ success: false, message: '获取商品详情失败' });
  }
});

router.post('/', (req, res) => {
  try {
    const { sku, name, category, inventory, daily_sales, safety_stock, supplier, purchase_cycle, unit, price } = req.body;

    if (!sku || !name) {
      return res.status(400).json({ success: false, message: 'SKU和商品名称不能为空' });
    }

    const existingProduct = db.prepare('SELECT id FROM products WHERE sku = ?').get(sku);
    
    if (existingProduct) {
      return res.status(400).json({ success: false, message: 'SKU已存在' });
    }

    const result = db.prepare(`
      INSERT INTO products (sku, name, category, inventory, daily_sales, safety_stock, supplier, purchase_cycle, unit, price)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      sku,
      name,
      category || null,
      inventory || 0,
      daily_sales || 0,
      safety_stock || 0,
      supplier || null,
      purchase_cycle || 7,
      unit || null,
      price || 0
    );

    const newProduct = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      message: '商品创建成功',
      data: newProduct
    });
  } catch (error) {
    console.error('创建商品失败:', error);
    res.status(500).json({ success: false, message: '创建商品失败' });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { sku, name, category, inventory, daily_sales, safety_stock, supplier, purchase_cycle, unit, price } = req.body;

    const existingProduct = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    
    if (!existingProduct) {
      return res.status(404).json({ success: false, message: '商品不存在' });
    }

    if (sku && sku !== existingProduct.sku) {
      const duplicateSku = db.prepare('SELECT id FROM products WHERE sku = ? AND id != ?').get(sku, id);
      if (duplicateSku) {
        return res.status(400).json({ success: false, message: 'SKU已存在' });
      }
    }

    db.prepare(`
      UPDATE products 
      SET sku = ?, name = ?, category = ?, inventory = ?, daily_sales = ?, 
          safety_stock = ?, supplier = ?, purchase_cycle = ?, unit = ?, price = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      sku || existingProduct.sku,
      name || existingProduct.name,
      category !== undefined ? category : existingProduct.category,
      inventory !== undefined ? inventory : existingProduct.inventory,
      daily_sales !== undefined ? daily_sales : existingProduct.daily_sales,
      safety_stock !== undefined ? safety_stock : existingProduct.safety_stock,
      supplier !== undefined ? supplier : existingProduct.supplier,
      purchase_cycle !== undefined ? purchase_cycle : existingProduct.purchase_cycle,
      unit !== undefined ? unit : existingProduct.unit,
      price !== undefined ? price : existingProduct.price,
      id
    );

    const updatedProduct = db.prepare('SELECT * FROM products WHERE id = ?').get(id);

    res.json({
      success: true,
      message: '商品更新成功',
      data: updatedProduct
    });
  } catch (error) {
    console.error('更新商品失败:', error);
    res.status(500).json({ success: false, message: '更新商品失败' });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;

    const existingProduct = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    
    if (!existingProduct) {
      return res.status(404).json({ success: false, message: '商品不存在' });
    }

    db.prepare('DELETE FROM products WHERE id = ?').run(id);

    res.json({
      success: true,
      message: '商品删除成功'
    });
  } catch (error) {
    console.error('删除商品失败:', error);
    res.status(500).json({ success: false, message: '删除商品失败' });
  }
});

router.get('/categories/list', (req, res) => {
  try {
    const categories = db.prepare(`
      SELECT DISTINCT category 
      FROM products 
      WHERE category IS NOT NULL AND category != ''
      ORDER BY category
    `).all().map(row => row.category);

    res.json({ success: true, data: categories });
  } catch (error) {
    console.error('获取分类列表失败:', error);
    res.status(500).json({ success: false, message: '获取分类列表失败' });
  }
});

module.exports = router;

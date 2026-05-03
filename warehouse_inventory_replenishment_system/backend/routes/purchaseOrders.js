const express = require('express');
const router = express.Router();
const db = require('../database/db');
const { InventoryService, CHANGE_TYPES } = require('../services/inventoryService');

const inventoryService = new InventoryService();

const ORDER_STATUSES = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  IN_TRANSIT: 'in_transit',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled'
};

router.get('/', (req, res) => {
  try {
    const { page = 1, pageSize = 20, status, productId } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    
    let query = `
      SELECT po.*, p.sku, p.name as product_name, p.unit
      FROM purchase_orders po
      LEFT JOIN products p ON po.product_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      query += ' AND po.status = ?';
      params.push(status);
    }

    if (productId) {
      query += ' AND po.product_id = ?';
      params.push(productId);
    }

    const countQuery = query.replace(
      'SELECT po.*, p.sku, p.name as product_name, p.unit',
      'SELECT COUNT(*) as total'
    );
    const total = db.prepare(countQuery).get(...params).total;

    query += ' ORDER BY po.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(pageSize), offset);

    const orders = db.prepare(query).all(...params);

    res.json({
      success: true,
      data: {
        orders,
        pagination: {
          page: parseInt(page),
          pageSize: parseInt(pageSize),
          total,
          totalPages: Math.ceil(total / parseInt(pageSize))
        }
      }
    });
  } catch (error) {
    console.error('获取采购单列表失败:', error);
    res.status(500).json({ success: false, message: '获取采购单列表失败' });
  }
});

router.get('/:id', (req, res) => {
  try {
    const order = db.prepare(`
      SELECT po.*, p.sku, p.name as product_name, p.unit, p.supplier as product_supplier
      FROM purchase_orders po
      LEFT JOIN products p ON po.product_id = p.id
      WHERE po.id = ?
    `).get(req.params.id);
    
    if (!order) {
      return res.status(404).json({ success: false, message: '采购单不存在' });
    }

    res.json({ success: true, data: order });
  } catch (error) {
    console.error('获取采购单详情失败:', error);
    res.status(500).json({ success: false, message: '获取采购单详情失败' });
  }
});

router.post('/', (req, res) => {
  try {
    const { productId, supplier, quantity, unitPrice, expectedArrivalDate } = req.body;

    if (!productId || !quantity) {
      return res.status(400).json({ success: false, message: '商品ID和数量不能为空' });
    }

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    
    if (!product) {
      return res.status(404).json({ success: false, message: '商品不存在' });
    }

    const orderNumber = `PO${Date.now().toString().slice(-10)}`;
    const finalUnitPrice = unitPrice || product.price;
    const totalAmount = quantity * finalUnitPrice;

    const result = db.prepare(`
      INSERT INTO purchase_orders 
      (order_number, product_id, supplier, quantity, unit_price, total_amount, status, expected_arrival_date)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
    `).run(
      orderNumber,
      productId,
      supplier || product.supplier,
      quantity,
      finalUnitPrice,
      totalAmount,
      expectedArrivalDate || null
    );

    const newOrder = db.prepare(`
      SELECT po.*, p.sku, p.name as product_name
      FROM purchase_orders po
      LEFT JOIN products p ON po.product_id = p.id
      WHERE po.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      message: '采购单创建成功',
      data: newOrder
    });
  } catch (error) {
    console.error('创建采购单失败:', error);
    res.status(500).json({ success: false, message: '创建采购单失败' });
  }
});

router.put('/:id/confirm', (req, res) => {
  try {
    const { id } = req.params;
    const { operator } = req.body;

    const order = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(id);
    
    if (!order) {
      return res.status(404).json({ success: false, message: '采购单不存在' });
    }

    if (order.status !== ORDER_STATUSES.PENDING) {
      return res.status(400).json({ 
        success: false, 
        message: `只有待确认的采购单才能确认，当前状态: ${order.status}` 
      });
    }

    db.prepare(`
      UPDATE purchase_orders 
      SET status = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(ORDER_STATUSES.CONFIRMED, id);

    const updatedOrder = db.prepare(`
      SELECT po.*, p.sku, p.name as product_name
      FROM purchase_orders po
      LEFT JOIN products p ON po.product_id = p.id
      WHERE po.id = ?
    `).get(id);

    res.json({
      success: true,
      message: '采购单确认成功',
      data: updatedOrder
    });
  } catch (error) {
    console.error('确认采购单失败:', error);
    res.status(500).json({ success: false, message: '确认采购单失败' });
  }
});

router.put('/:id/receive', (req, res) => {
  try {
    const { id } = req.params;
    const { actualQuantity, operator } = req.body;

    const order = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(id);
    
    if (!order) {
      return res.status(404).json({ success: false, message: '采购单不存在' });
    }

    if (order.status !== ORDER_STATUSES.CONFIRMED && order.status !== ORDER_STATUSES.IN_TRANSIT) {
      return res.status(400).json({ 
        success: false, 
        message: `只有已确认或运输中的采购单才能收货，当前状态: ${order.status}` 
      });
    }

    const receiveQuantity = actualQuantity || order.quantity;

    const transaction = db.transaction(() => {
      inventoryService.purchaseArrival(
        order.product_id,
        receiveQuantity,
        `采购单到货: ${order.order_number}`,
        operator || 'admin',
        order.order_number
      );

      db.prepare(`
        UPDATE purchase_orders 
        SET status = ?, actual_arrival_date = CURRENT_DATE, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(ORDER_STATUSES.DELIVERED, id);
    });

    transaction();

    const updatedOrder = db.prepare(`
      SELECT po.*, p.sku, p.name as product_name
      FROM purchase_orders po
      LEFT JOIN products p ON po.product_id = p.id
      WHERE po.id = ?
    `).get(id);

    res.json({
      success: true,
      message: '采购单收货成功，库存已更新',
      data: {
        order: updatedOrder,
        receivedQuantity: receiveQuantity
      }
    });
  } catch (error) {
    console.error('采购单收货失败:', error);
    res.status(500).json({ success: false, message: error.message || '采购单收货失败' });
  }
});

router.put('/:id/cancel', (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const order = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(id);
    
    if (!order) {
      return res.status(404).json({ success: false, message: '采购单不存在' });
    }

    if (order.status === ORDER_STATUSES.DELIVERED || order.status === ORDER_STATUSES.CANCELLED) {
      return res.status(400).json({ 
        success: false, 
        message: `已完成或已取消的采购单不能取消，当前状态: ${order.status}` 
      });
    }

    db.prepare(`
      UPDATE purchase_orders 
      SET status = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(ORDER_STATUSES.CANCELLED, id);

    const updatedOrder = db.prepare(`
      SELECT po.*, p.sku, p.name as product_name
      FROM purchase_orders po
      LEFT JOIN products p ON po.product_id = p.id
      WHERE po.id = ?
    `).get(id);

    res.json({
      success: true,
      message: '采购单取消成功',
      data: updatedOrder
    });
  } catch (error) {
    console.error('取消采购单失败:', error);
    res.status(500).json({ success: false, message: '取消采购单失败' });
  }
});

router.get('/stats/summary', (req, res) => {
  try {
    const stats = db.prepare(`
      SELECT 
        status,
        COUNT(*) as count,
        SUM(quantity) as total_quantity,
        SUM(total_amount) as total_amount
      FROM purchase_orders
      GROUP BY status
    `).all();

    const summary = {
      total: stats.reduce((acc, s) => acc + s.count, 0),
      pending: stats.find(s => s.status === ORDER_STATUSES.PENDING) || { count: 0, total_quantity: 0, total_amount: 0 },
      confirmed: stats.find(s => s.status === ORDER_STATUSES.CONFIRMED) || { count: 0, total_quantity: 0, total_amount: 0 },
      in_transit: stats.find(s => s.status === ORDER_STATUSES.IN_TRANSIT) || { count: 0, total_quantity: 0, total_amount: 0 },
      delivered: stats.find(s => s.status === ORDER_STATUSES.DELIVERED) || { count: 0, total_quantity: 0, total_amount: 0 },
      cancelled: stats.find(s => s.status === ORDER_STATUSES.CANCELLED) || { count: 0, total_quantity: 0, total_amount: 0 }
    };

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('获取采购单统计失败:', error);
    res.status(500).json({ success: false, message: '获取采购单统计失败' });
  }
});

module.exports = router;

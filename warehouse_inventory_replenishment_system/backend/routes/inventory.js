const express = require('express');
const router = express.Router();
const { InventoryService, CHANGE_TYPES } = require('../services/inventoryService');

const inventoryService = new InventoryService();

router.post('/adjust', (req, res) => {
  try {
    const { productId, newInventory, reason, operator } = req.body;

    if (!productId || newInventory === undefined || newInventory === null) {
      return res.status(400).json({ success: false, message: '商品ID和新库存不能为空' });
    }

    const result = inventoryService.adjust(
      productId,
      newInventory,
      reason || '管理员库存调整',
      operator || 'admin'
    );

    res.json({
      success: true,
      message: '库存调整成功',
      data: result
    });
  } catch (error) {
    console.error('库存调整失败:', error);
    res.status(500).json({ success: false, message: error.message || '库存调整失败' });
  }
});

router.post('/inbound', (req, res) => {
  try {
    const { productId, quantity, reason, operator, referenceId } = req.body;

    if (!productId || !quantity) {
      return res.status(400).json({ success: false, message: '商品ID和数量不能为空' });
    }

    const result = inventoryService.inbound(
      productId,
      quantity,
      reason || '入库',
      operator || 'admin',
      referenceId
    );

    res.json({
      success: true,
      message: '入库成功',
      data: result
    });
  } catch (error) {
    console.error('入库失败:', error);
    res.status(500).json({ success: false, message: error.message || '入库失败' });
  }
});

router.post('/outbound', (req, res) => {
  try {
    const { productId, quantity, reason, operator, referenceId } = req.body;

    if (!productId || !quantity) {
      return res.status(400).json({ success: false, message: '商品ID和数量不能为空' });
    }

    const result = inventoryService.outbound(
      productId,
      quantity,
      reason || '出库',
      operator || 'admin',
      referenceId
    );

    res.json({
      success: true,
      message: '出库成功',
      data: result
    });
  } catch (error) {
    console.error('出库失败:', error);
    res.status(500).json({ success: false, message: error.message || '出库失败' });
  }
});

router.get('/changes', (req, res) => {
  try {
    const { productId, page = 1, pageSize = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);

    const changes = inventoryService.getInventoryChanges(
      productId,
      parseInt(pageSize),
      offset
    );

    const db = require('../database/db');
    let countQuery = 'SELECT COUNT(*) as total FROM inventory_changes WHERE 1=1';
    const countParams = [];

    if (productId) {
      countQuery += ' AND product_id = ?';
      countParams.push(productId);
    }

    const total = db.prepare(countQuery).get(...countParams).total;

    const changesWithTypeText = changes.map(change => ({
      ...change,
      changeTypeText: inventoryService.getChangeTypeText(change.change_type)
    }));

    res.json({
      success: true,
      data: {
        changes: changesWithTypeText,
        pagination: {
          page: parseInt(page),
          pageSize: parseInt(pageSize),
          total,
          totalPages: Math.ceil(total / parseInt(pageSize))
        }
      }
    });
  } catch (error) {
    console.error('获取库存变更记录失败:', error);
    res.status(500).json({ success: false, message: '获取库存变更记录失败' });
  }
});

router.get('/stats', (req, res) => {
  try {
    const db = require('../database/db');
    
    const { productId, startDate, endDate } = req.query;
    
    let query = `
      SELECT 
        change_type,
        SUM(CASE WHEN quantity > 0 THEN quantity ELSE 0 END) as total_inbound,
        SUM(CASE WHEN quantity < 0 THEN ABS(quantity) ELSE 0 END) as total_outbound,
        COUNT(*) as change_count
      FROM inventory_changes
      WHERE 1=1
    `;
    const params = [];

    if (productId) {
      query += ' AND product_id = ?';
      params.push(productId);
    }

    if (startDate) {
      query += ' AND created_at >= ?';
      params.push(startDate);
    }

    if (endDate) {
      query += ' AND created_at <= ?';
      params.push(endDate);
    }

    query += ' GROUP BY change_type';

    const stats = db.prepare(query).all(...params);

    const statsWithText = stats.map(stat => ({
      ...stat,
      changeTypeText: inventoryService.getChangeTypeText(stat.change_type)
    }));

    const summary = stats.reduce(
      (acc, stat) => ({
        totalInbound: acc.totalInbound + stat.total_inbound,
        totalOutbound: acc.totalOutbound + stat.total_outbound,
        netChange: acc.netChange + (stat.total_inbound - stat.total_outbound)
      }),
      { totalInbound: 0, totalOutbound: 0, netChange: 0 }
    );

    res.json({
      success: true,
      data: {
        stats: statsWithText,
        summary,
        filter: {
          productId: productId || null,
          startDate: startDate || null,
          endDate: endDate || null
        }
      }
    });
  } catch (error) {
    console.error('获取库存统计失败:', error);
    res.status(500).json({ success: false, message: '获取库存统计失败' });
  }
});

module.exports = router;

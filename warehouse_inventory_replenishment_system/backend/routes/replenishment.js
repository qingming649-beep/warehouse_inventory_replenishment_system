const express = require('express');
const router = express.Router();
const replenishmentService = require('../services/replenishmentService');

router.get('/recommendations', (req, res) => {
  try {
    const recommendations = replenishmentService.getReplenishmentRecommendations();

    res.json({
      success: true,
      data: {
        recommendations,
        summary: {
          total: recommendations.length,
          critical: recommendations.filter(r => r.urgency === 'critical').length,
          high: recommendations.filter(r => r.urgency === 'high').length,
          medium: recommendations.filter(r => r.urgency === 'medium').length,
          low: recommendations.filter(r => r.urgency === 'low').length
        }
      }
    });
  } catch (error) {
    console.error('获取补货建议失败:', error);
    res.status(500).json({ success: false, message: '获取补货建议失败' });
  }
});

router.post('/generate-purchase-order', (req, res) => {
  try {
    const { productId, recommendedQuantity } = req.body;

    if (!productId) {
      return res.status(400).json({ success: false, message: '商品ID不能为空' });
    }

    const purchaseOrder = replenishmentService.generatePurchaseOrder(productId, recommendedQuantity);

    res.json({
      success: true,
      message: '采购单生成成功',
      data: purchaseOrder
    });
  } catch (error) {
    console.error('生成采购单失败:', error);
    res.status(500).json({ success: false, message: error.message || '生成采购单失败' });
  }
});

router.post('/generate-multiple', (req, res) => {
  try {
    const { productIds } = req.body;

    if (!productIds || !Array.isArray(productIds) || productIds.length === 0) {
      return res.status(400).json({ success: false, message: '商品ID列表不能为空' });
    }

    const purchaseOrders = [];
    const errors = [];

    for (const productId of productIds) {
      try {
        const purchaseOrder = replenishmentService.generatePurchaseOrder(productId);
        purchaseOrders.push(purchaseOrder);
      } catch (error) {
        errors.push({ productId, message: error.message });
      }
    }

    res.json({
      success: true,
      data: {
        purchaseOrders,
        errors,
        totalSuccess: purchaseOrders.length,
        totalFailed: errors.length
      }
    });
  } catch (error) {
    console.error('批量生成采购单失败:', error);
    res.status(500).json({ success: false, message: '批量生成采购单失败' });
  }
});

router.get('/calculate/:productId', (req, res) => {
  try {
    const { productId } = req.params;
    const db = require('../database/db');
    
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    
    if (!product) {
      return res.status(404).json({ success: false, message: '商品不存在' });
    }

    const calculation = replenishmentService.calculateRecommendedQuantity(product);
    const needsReplenishment = replenishmentService.needsReplenishment(product);
    const urgency = replenishmentService.calculateUrgency(product, calculation);
    const estimatedStockoutDays = replenishmentService.calculateEstimatedStockoutDays(product);

    res.json({
      success: true,
      data: {
        product: {
          id: product.id,
          sku: product.sku,
          name: product.name,
          inventory: product.inventory,
          daily_sales: product.daily_sales,
          safety_stock: product.safety_stock,
          purchase_cycle: product.purchase_cycle,
          supplier: product.supplier
        },
        calculation: {
          ...calculation,
          needsReplenishment,
          urgency,
          estimatedStockoutDays: estimatedStockoutDays === Infinity ? '无限' : estimatedStockoutDays
        },
        explanation: {
          replenishmentPoint: `补货点 = 安全库存(${product.safety_stock}) + 日均销量(${product.daily_sales}) × 采购周期(${product.purchase_cycle}) = ${calculation.replenishmentPoint}`,
          targetInventory: `目标库存 = 安全库存(${product.safety_stock}) + 日均销量(${product.daily_sales}) × 采购周期(${product.purchase_cycle}) × 2 = ${calculation.targetInventory}`,
          recommendedQuantity: `建议补货量 = 目标库存(${calculation.targetInventory}) - 当前库存(${product.inventory}) = ${calculation.recommendedQuantity}`,
          urgency: `紧急程度: ${urgency} ${estimatedStockoutDays === Infinity ? '(日均销量为0)' : `(预计缺货天数: ${estimatedStockoutDays}天)`}`
        }
      }
    });
  } catch (error) {
    console.error('计算补货信息失败:', error);
    res.status(500).json({ success: false, message: '计算补货信息失败' });
  }
});

module.exports = router;

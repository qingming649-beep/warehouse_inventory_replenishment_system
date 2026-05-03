const db = require('../database/db');

class ReplenishmentService {
  calculateReplenishmentPoint(product) {
    return product.safety_stock + product.daily_sales * product.purchase_cycle;
  }

  calculateRecommendedQuantity(product) {
    const replenishmentPoint = this.calculateReplenishmentPoint(product);
    const targetInventory = product.safety_stock + product.daily_sales * product.purchase_cycle * 2;
    const recommendedQuantity = Math.max(0, Math.ceil(targetInventory - product.inventory));
    return {
      replenishmentPoint,
      targetInventory,
      recommendedQuantity,
      currentInventory: product.inventory,
      dailySales: product.daily_sales,
      safetyStock: product.safety_stock,
      purchaseCycle: product.purchase_cycle
    };
  }

  needsReplenishment(product) {
    const replenishmentPoint = this.calculateReplenishmentPoint(product);
    return product.inventory <= replenishmentPoint;
  }

  getReplenishmentRecommendations() {
    const products = db.prepare('SELECT * FROM products').all();
    
    const recommendations = products.map(product => {
      const calculation = this.calculateRecommendedQuantity(product);
      const needsReplenish = this.needsReplenishment(product);
      const urgency = this.calculateUrgency(product, calculation);
      
      return {
        ...product,
        ...calculation,
        needsReplenishment: needsReplenish,
        urgency,
        estimatedStockoutDays: this.calculateEstimatedStockoutDays(product)
      };
    });

    return recommendations
      .filter(r => r.needsReplenishment || r.urgency === 'high')
      .sort((a, b) => {
        const urgencyOrder = { critical: 0, high: 1, medium: 2, low: 3 };
        if (urgencyOrder[a.urgency] !== urgencyOrder[b.urgency]) {
          return urgencyOrder[a.urgency] - urgencyOrder[b.urgency];
        }
        return (a.estimatedStockoutDays || Infinity) - (b.estimatedStockoutDays || Infinity);
      });
  }

  calculateUrgency(product, calculation) {
    const stockoutDays = this.calculateEstimatedStockoutDays(product);
    
    if (stockoutDays <= 0) {
      return 'critical';
    } else if (stockoutDays <= product.purchase_cycle) {
      return 'high';
    } else if (stockoutDays <= product.purchase_cycle * 1.5) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  calculateEstimatedStockoutDays(product) {
    if (product.daily_sales <= 0) {
      return Infinity;
    }
    return Math.floor(product.inventory / product.daily_sales);
  }

  generatePurchaseOrder(productId, recommendedQuantity) {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    
    if (!product) {
      throw new Error('商品不存在');
    }

    const orderNumber = `PO${Date.now().toString().slice(-10)}`;
    const quantity = recommendedQuantity || this.calculateRecommendedQuantity(product).recommendedQuantity;
    const totalAmount = quantity * product.price;

    const result = db.prepare(`
      INSERT INTO purchase_orders (order_number, product_id, supplier, quantity, unit_price, total_amount, status)
      VALUES (?, ?, ?, ?, ?, ?, 'pending')
    `).run(orderNumber, productId, product.supplier, quantity, product.price, totalAmount);

    return {
      id: result.lastInsertRowid,
      orderNumber,
      productId,
      supplier: product.supplier,
      quantity,
      unitPrice: product.price,
      totalAmount,
      status: 'pending'
    };
  }
}

module.exports = new ReplenishmentService();

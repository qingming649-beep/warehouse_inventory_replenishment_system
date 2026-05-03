const db = require('../database/db');

const CHANGE_TYPES = {
  INBOUND: 'inbound',
  OUTBOUND: 'outbound',
  ADJUSTMENT: 'adjustment',
  PURCHASE_ARRIVAL: 'purchase_arrival',
  RETURN: 'return',
  DAMAGE: 'damage'
};

class InventoryService {
  adjustInventory(productId, quantity, changeType, reason, operator = 'system', referenceId = null) {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    
    if (!product) {
      throw new Error('商品不存在');
    }

    const previousInventory = product.inventory;
    const newInventory = previousInventory + quantity;

    if (newInventory < 0) {
      throw new Error('库存不足，调整后库存不能为负数');
    }

    const transaction = db.transaction(() => {
      db.prepare(`
        UPDATE products 
        SET inventory = ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(newInventory, productId);

      db.prepare(`
        INSERT INTO inventory_changes 
        (product_id, change_type, quantity, previous_inventory, new_inventory, reason, operator, reference_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        productId,
        changeType,
        quantity,
        previousInventory,
        newInventory,
        reason,
        operator,
        referenceId
      );
    });

    transaction();

    return {
      productId,
      previousInventory,
      newInventory,
      changeAmount: quantity,
      changeType,
      timestamp: new Date().toISOString()
    };
  }

  inbound(productId, quantity, reason, operator = 'system', referenceId = null) {
    if (quantity <= 0) {
      throw new Error('入库数量必须大于0');
    }
    return this.adjustInventory(
      productId,
      quantity,
      CHANGE_TYPES.INBOUND,
      reason || '入库',
      operator,
      referenceId
    );
  }

  outbound(productId, quantity, reason, operator = 'system', referenceId = null) {
    if (quantity <= 0) {
      throw new Error('出库数量必须大于0');
    }
    return this.adjustInventory(
      productId,
      -quantity,
      CHANGE_TYPES.OUTBOUND,
      reason || '出库',
      operator,
      referenceId
    );
  }

  purchaseArrival(productId, quantity, reason, operator = 'system', referenceId = null) {
    if (quantity <= 0) {
      throw new Error('采购到货数量必须大于0');
    }
    return this.adjustInventory(
      productId,
      quantity,
      CHANGE_TYPES.PURCHASE_ARRIVAL,
      reason || '采购到货',
      operator,
      referenceId
    );
  }

  returnInventory(productId, quantity, reason, operator = 'system', referenceId = null) {
    if (quantity <= 0) {
      throw new Error('退货数量必须大于0');
    }
    return this.adjustInventory(
      productId,
      quantity,
      CHANGE_TYPES.RETURN,
      reason || '退货入库',
      operator,
      referenceId
    );
  }

  damage(productId, quantity, reason, operator = 'system', referenceId = null) {
    if (quantity <= 0) {
      throw new Error('报损数量必须大于0');
    }
    return this.adjustInventory(
      productId,
      -quantity,
      CHANGE_TYPES.DAMAGE,
      reason || '报损出库',
      operator,
      referenceId
    );
  }

  adjust(productId, newInventory, reason, operator = 'system') {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    
    if (!product) {
      throw new Error('商品不存在');
    }

    if (newInventory < 0) {
      throw new Error('库存不能为负数');
    }

    const quantity = newInventory - product.inventory;
    
    if (quantity === 0) {
      return {
        productId,
        previousInventory: product.inventory,
        newInventory: product.inventory,
        changeAmount: 0,
        changeType: CHANGE_TYPES.ADJUSTMENT,
        timestamp: new Date().toISOString(),
        message: '库存数量未变化'
      };
    }

    return this.adjustInventory(
      productId,
      quantity,
      CHANGE_TYPES.ADJUSTMENT,
      reason || '库存调整',
      operator,
      null
    );
  }

  getInventoryChanges(productId = null, limit = 100, offset = 0) {
    let query = `
      SELECT ic.*, p.sku, p.name as product_name, p.unit
      FROM inventory_changes ic
      LEFT JOIN products p ON ic.product_id = p.id
    `;
    const params = [];

    if (productId) {
      query += ' WHERE ic.product_id = ?';
      params.push(productId);
    }

    query += ' ORDER BY ic.created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    return db.prepare(query).all(...params);
  }

  getChangeTypeText(changeType) {
    const typeTexts = {
      [CHANGE_TYPES.INBOUND]: '入库',
      [CHANGE_TYPES.OUTBOUND]: '出库',
      [CHANGE_TYPES.ADJUSTMENT]: '库存调整',
      [CHANGE_TYPES.PURCHASE_ARRIVAL]: '采购到货',
      [CHANGE_TYPES.RETURN]: '退货入库',
      [CHANGE_TYPES.DAMAGE]: '报损出库'
    };
    return typeTexts[changeType] || changeType;
  }
}

module.exports = { InventoryService, CHANGE_TYPES };

import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, Table, Alert, Spin, Tag, Typography } from 'antd';
import {
  ShoppingOutlined,
  ShoppingCartOutlined,
  WarningOutlined,
  HistoryOutlined
} from '@ant-design/icons';
import { dashboardApi } from '../services/api';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

const getUrgencyColor = (urgency) => {
  switch (urgency) {
    case 'critical':
      return 'red';
    case 'high':
      return 'orange';
    case 'medium':
      return 'gold';
    default:
      return 'green';
  }
};

const getUrgencyText = (urgency) => {
  switch (urgency) {
    case 'critical':
      return '紧急';
    case 'high':
      return '高';
    case 'medium':
      return '中';
    default:
      return '低';
  }
};

function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const response = await dashboardApi.getStats();
      setStats(response.data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const recentChangesColumns = [
    {
      title: '商品',
      key: 'product',
      render: (_, record) => (
        <div>
          <Text strong>{record.sku}</Text>
          <br />
          <Text type="secondary">{record.product_name}</Text>
        </div>
      )
    },
    {
      title: '变更类型',
      dataIndex: 'change_type',
      key: 'change_type',
      render: (type) => {
        const typeMap = {
          inbound: { text: '入库', color: 'green' },
          outbound: { text: '出库', color: 'red' },
          adjustment: { text: '库存调整', color: 'blue' },
          purchase_arrival: { text: '采购到货', color: 'purple' }
        };
        const info = typeMap[type] || { text: type, color: 'default' };
        return <Tag color={info.color}>{info.text}</Tag>;
      }
    },
    {
      title: '变更数量',
      key: 'quantity',
      render: (_, record) => (
        <Text style={{ color: record.quantity > 0 ? '#52c41a' : '#ff4d4f' }}>
          {record.quantity > 0 ? '+' : ''}{record.quantity}
        </Text>
      )
    },
    {
      title: '变更前库存',
      dataIndex: 'previous_inventory',
      key: 'previous_inventory'
    },
    {
      title: '变更后库存',
      dataIndex: 'new_inventory',
      key: 'new_inventory'
    },
    {
      title: '时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (time) => dayjs(time).format('YYYY-MM-DD HH:mm:ss')
    }
  ];

  const lowStockColumns = [
    {
      title: 'SKU',
      dataIndex: 'sku',
      key: 'sku'
    },
    {
      title: '商品名称',
      dataIndex: 'name',
      key: 'name'
    },
    {
      title: '当前库存',
      dataIndex: 'inventory',
      key: 'inventory',
      render: (inventory, record) => (
        <Text className="inventory-low">{inventory}</Text>
      )
    },
    {
      title: '安全库存',
      dataIndex: 'safety_stock',
      key: 'safety_stock'
    },
    {
      title: '日均销量',
      dataIndex: 'daily_sales',
      key: 'daily_sales'
    },
    {
      title: '缺货风险',
      key: 'risk',
      render: (_, record) => {
        const days = record.daily_sales > 0 ? Math.floor(record.inventory / record.daily_sales) : Infinity;
        if (days <= 0) return <Tag color="red">已缺货</Tag>;
        if (days <= 7) return <Tag color="orange">{days}天后缺货</Tag>;
        return <Tag color="gold">{days}天后缺货</Tag>;
      }
    }
  ];

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        message="加载失败"
        description={error}
        type="error"
        showIcon
      />
    );
  }

  const { productStats, orderStats, recentChanges, lowStockProducts } = stats || {};

  return (
    <div>
      <Title level={3}>仪表板</Title>
      
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card className="dashboard-stat-card">
            <Statistic
              title="商品总数"
              value={productStats?.total_products || 0}
              prefix={<ShoppingOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="dashboard-stat-card">
            <Statistic
              title="库存不足商品"
              value={productStats?.below_safety_stock || 0}
              prefix={<WarningOutlined />}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="dashboard-stat-card">
            <Statistic
              title="待处理采购单"
              value={orderStats?.pending_orders || 0}
              prefix={<ShoppingCartOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="dashboard-stat-card">
            <Statistic
              title="已完成采购单"
              value={orderStats?.delivered_orders || 0}
              prefix={<HistoryOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
      </Row>

      {lowStockProducts && lowStockProducts.length > 0 && (
        <Alert
          message={`⚠️ 有 ${lowStockProducts.length} 个商品库存低于安全库存，请及时补货！`}
          type="warning"
          showIcon
          style={{ marginBottom: 24 }}
        />
      )}

      <Row gutter={16}>
        <Col span={24} style={{ marginBottom: 24 }}>
          <Card title="库存预警商品" extra={<Tag color="orange">需要关注</Tag>}>
            <Table
              columns={lowStockColumns}
              dataSource={lowStockProducts}
              rowKey="id"
              pagination={false}
              size="small"
            />
          </Card>
        </Col>

        <Col span={24}>
          <Card title="最近库存变更记录">
            <Table
              columns={recentChangesColumns}
              dataSource={recentChanges}
              rowKey="id"
              pagination={false}
              size="small"
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
}

export default Dashboard;

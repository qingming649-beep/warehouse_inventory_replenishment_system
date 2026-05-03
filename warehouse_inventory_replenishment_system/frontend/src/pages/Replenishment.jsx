import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Card,
  Typography,
  Tag,
  Statistic,
  Row,
  Col,
  Space,
  Modal,
  message,
  Descriptions,
  Popconfirm,
  Checkbox
} from 'antd';
import {
  ReloadOutlined,
  ShoppingCartOutlined,
  EyeOutlined,
  CheckOutlined
} from '@ant-design/icons';
import { replenishmentApi, replenishmentService } from '../services/api';

const { Title, Text } = Typography;

function Replenishment() {
  const [loading, setLoading] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [summary, setSummary] = useState({});
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [generating, setGenerating] = useState(false);

  const fetchRecommendations = async () => {
    try {
      setLoading(true);
      const response = await replenishmentApi.getRecommendations();
      setRecommendations(response.data.recommendations);
      setSummary(response.data.summary);
    } catch (error) {
      message.error('获取补货建议失败: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecommendations();
  }, []);

  const getUrgencyTag = (urgency) => {
    const config = {
      critical: { color: 'red', text: '紧急' },
      high: { color: 'orange', text: '高' },
      medium: { color: 'gold', text: '中' },
      low: { color: 'green', text: '低' }
    };
    const { color, text } = config[urgency] || config.low;
    return <Tag color={color}>{text}</Tag>;
  };

  const handleViewDetail = async (record) => {
    try {
      const response = await replenishmentApi.calculate(record.id);
      setSelectedProduct(response.data);
      setDetailModalVisible(true);
    } catch (error) {
      message.error('获取详细信息失败: ' + error.message);
    }
  };

  const handleGeneratePO = async (productId, recommendedQuantity) => {
    try {
      setGenerating(true);
      await replenishmentApi.generatePurchaseOrder({
        productId,
        recommendedQuantity
      });
      message.success('采购单生成成功');
      fetchRecommendations();
    } catch (error) {
      message.error('生成采购单失败: ' + error.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleBatchGenerate = async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请先选择商品');
      return;
    }

    try {
      setGenerating(true);
      const response = await replenishmentApi.generateMultiple({
        productIds: selectedRowKeys
      });
      message.success(`成功生成 ${response.data.totalSuccess} 个采购单`);
      if (response.data.totalFailed > 0) {
        message.warning(`${response.data.totalFailed} 个采购单生成失败`);
      }
      setSelectedRowKeys([]);
      fetchRecommendations();
    } catch (error) {
      message.error('批量生成采购单失败: ' + error.message);
    } finally {
      setGenerating(false);
    }
  };

  const columns = [
    {
      title: 'SKU',
      dataIndex: 'sku',
      key: 'sku',
      width: 100
    },
    {
      title: '商品名称',
      dataIndex: 'name',
      key: 'name',
      width: 150
    },
    {
      title: '当前库存',
      dataIndex: 'inventory',
      key: 'inventory',
      width: 100,
      render: (inventory) => (
        <Text className="inventory-low">{inventory}</Text>
      )
    },
    {
      title: '日均销量',
      dataIndex: 'daily_sales',
      key: 'daily_sales',
      width: 100
    },
    {
      title: '安全库存',
      dataIndex: 'safety_stock',
      key: 'safety_stock',
      width: 100
    },
    {
      title: '补货点',
      dataIndex: 'replenishmentPoint',
      key: 'replenishmentPoint',
      width: 100,
      render: (point) => <Text strong>{point}</Text>
    },
    {
      title: '建议补货量',
      dataIndex: 'recommendedQuantity',
      key: 'recommendedQuantity',
      width: 120,
      render: (quantity) => (
        <Tag color="blue" style={{ fontSize: 14, fontWeight: 'bold' }}>
          {quantity}
        </Tag>
      )
    },
    {
      title: '预计缺货天数',
      dataIndex: 'estimatedStockoutDays',
      key: 'estimatedStockoutDays',
      width: 120,
      render: (days) => {
        if (days === Infinity || days === '无限') {
          return <Tag color="green">不会缺货</Tag>;
        }
        if (days <= 0) {
          return <Tag color="red">已缺货</Tag>;
        }
        return <Tag color={days <= 7 ? 'orange' : 'gold'}>{days} 天</Tag>;
      }
    },
    {
      title: '紧急程度',
      dataIndex: 'urgency',
      key: 'urgency',
      width: 100,
      render: (urgency) => getUrgencyTag(urgency)
    },
    {
      title: '供应商',
      dataIndex: 'supplier',
      key: 'supplier',
      width: 120
    },
    {
      title: '操作',
      key: 'action',
      width: 180,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Button
            icon={<EyeOutlined />}
            size="small"
            onClick={() => handleViewDetail(record)}
          >
            详情
          </Button>
          <Popconfirm
            title={`确定要为该商品生成采购单吗？\n建议补货量: ${record.recommendedQuantity}`}
            onConfirm={() => handleGeneratePO(record.id, record.recommendedQuantity)}
            okText="确定"
            cancelText="取消"
          >
            <Button
              icon={<ShoppingCartOutlined />}
              size="small"
              type="primary"
              loading={generating}
            >
              生成采购单
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: (newSelectedRowKeys) => {
      setSelectedRowKeys(newSelectedRowKeys);
    }
  };

  return (
    <div>
      <Title level={3}>补货建议</Title>
      
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col span={6}>
            <Statistic
              title="需要补货商品"
              value={summary.total || 0}
              valueStyle={{ color: '#ff4d4f' }}
              prefix={<ReloadOutlined />}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="紧急"
              value={summary.critical || 0}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="高优先级"
              value={summary.high || 0}
              valueStyle={{ color: '#fa8c16' }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="中/低优先级"
              value={(summary.medium || 0) + (summary.low || 0)}
              valueStyle={{ color: '#faad14' }}
            />
          </Col>
        </Row>
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <Space>
          <Button
            type="primary"
            icon={<ReloadOutlined />}
            onClick={fetchRecommendations}
            loading={loading}
          >
            刷新建议
          </Button>
          <Button
            type="primary"
            icon={<ShoppingCartOutlined />}
            onClick={handleBatchGenerate}
            loading={generating}
            disabled={selectedRowKeys.length === 0}
          >
            批量生成采购单 ({selectedRowKeys.length})
          </Button>
          <Text type="secondary">
            提示：勾选左侧复选框后可批量生成采购单
          </Text>
        </Space>
      </Card>

      <Table
        columns={columns}
        dataSource={recommendations}
        rowKey="id"
        loading={loading}
        rowSelection={rowSelection}
        pagination={{
          pageSize: 10,
          showTotal: (total) => `共 ${total} 条建议`
        }}
        scroll={{ x: 1400 }}
      />

      <Card style={{ marginTop: 16 }}>
        <Title level={5}>补货计算公式说明</Title>
        <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="补货点">
            安全库存 + 日均销量 × 采购周期
            <br />
            <Text type="secondary">
              当库存小于等于补货点时，触发补货建议
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label="目标库存">
            安全库存 + 日均销量 × 采购周期 × 2
            <br />
            <Text type="secondary">
              考虑到未来两个采购周期的需求，确保不会缺货
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label="建议补货量">
            目标库存 - 当前库存
            <br />
            <Text type="secondary">
              确保补货后库存能覆盖未来两个采购周期
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label="紧急程度">
            <Tag color="red">紧急</Tag>：已缺货或预计0天内缺货
            <br />
            <Tag color="orange">高</Tag>：预计在采购周期内缺货
            <br />
            <Tag color="gold">中</Tag>：预计在1.5倍采购周期内缺货
            <br />
            <Tag color="green">低</Tag>：其他情况
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Modal
        title="补货计算详情"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={null}
        width={700}
      >
        {selectedProduct && (
          <div>
            <Card title="商品信息" size="small" style={{ marginBottom: 16 }}>
              <Descriptions column={2} size="small">
                <Descriptions.Item label="SKU">{selectedProduct.product.sku}</Descriptions.Item>
                <Descriptions.Item label="名称">{selectedProduct.product.name}</Descriptions.Item>
                <Descriptions.Item label="当前库存">{selectedProduct.product.inventory}</Descriptions.Item>
                <Descriptions.Item label="日均销量">{selectedProduct.product.daily_sales}</Descriptions.Item>
                <Descriptions.Item label="安全库存">{selectedProduct.product.safety_stock}</Descriptions.Item>
                <Descriptions.Item label="采购周期">{selectedProduct.product.purchase_cycle} 天</Descriptions.Item>
              </Descriptions>
            </Card>

            <Card title="计算结果" size="small" style={{ marginBottom: 16 }}>
              <Descriptions column={2} size="small">
                <Descriptions.Item label="补货点">
                  <Text strong>{selectedProduct.calculation.replenishmentPoint}</Text>
                </Descriptions.Item>
                <Descriptions.Item label="目标库存">
                  <Text strong>{selectedProduct.calculation.targetInventory}</Text>
                </Descriptions.Item>
                <Descriptions.Item label="建议补货量">
                  <Tag color="blue" style={{ fontSize: 16, fontWeight: 'bold' }}>
                    {selectedProduct.calculation.recommendedQuantity}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="是否需要补货">
                  {selectedProduct.calculation.needsReplenishment ? (
                    <Tag color="red">是</Tag>
                  ) : (
                    <Tag color="green">否</Tag>
                  )}
                </Descriptions.Item>
                <Descriptions.Item label="紧急程度">
                  {getUrgencyTag(selectedProduct.calculation.urgency)}
                </Descriptions.Item>
                <Descriptions.Item label="预计缺货天数">
                  {selectedProduct.calculation.estimatedStockoutDays}
                </Descriptions.Item>
              </Descriptions>
            </Card>

            <Card title="计算公式说明" size="small">
              <Descriptions column={1} size="small">
                <Descriptions.Item label="补货点">
                  {selectedProduct.explanation.replenishmentPoint}
                </Descriptions.Item>
                <Descriptions.Item label="目标库存">
                  {selectedProduct.explanation.targetInventory}
                </Descriptions.Item>
                <Descriptions.Item label="建议补货量">
                  {selectedProduct.explanation.recommendedQuantity}
                </Descriptions.Item>
                <Descriptions.Item label="紧急程度">
                  {selectedProduct.explanation.urgency}
                </Descriptions.Item>
              </Descriptions>
            </Card>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default Replenishment;

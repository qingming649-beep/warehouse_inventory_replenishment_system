import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Card,
  Typography,
  Tag,
  Space,
  Select,
  DatePicker,
  Input,
  Statistic,
  Row,
  Col,
  Descriptions
} from 'antd';
import {
  ReloadOutlined,
  SearchOutlined,
  InboxOutlined,
  Outlined,
  EditOutlined
} from '@ant-design/icons';
import { inventoryApi, productApi } from '../services/api';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;

const CHANGE_TYPE_MAP = {
  inbound: { text: '入库', color: 'green', icon: <InboxOutlined /> },
  outbound: { text: '出库', color: 'red', icon: <Outlined /> },
  adjustment: { text: '库存调整', color: 'blue', icon: <EditOutlined /> },
  purchase_arrival: { text: '采购到货', color: 'purple', icon: <InboxOutlined /> },
  return: { text: '退货入库', color: 'cyan', icon: <InboxOutlined /> },
  damage: { text: '报损出库', color: 'volcano', icon: <Outlined /> }
};

function InventoryChanges() {
  const [loading, setLoading] = useState(false);
  const [changes, setChanges] = useState([]);
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0
  });
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedType, setSelectedType] = useState(null);
  const [dateRange, setDateRange] = useState(null);

  const fetchChanges = async (page = 1, pageSize = 20) => {
    try {
      setLoading(true);
      const params = {
        page,
        pageSize,
        ...(selectedProduct && { productId: selectedProduct }),
        ...(dateRange && dateRange.length === 2 && {
          startDate: dateRange[0].format('YYYY-MM-DD'),
          endDate: dateRange[1].format('YYYY-MM-DD')
        })
      };
      const response = await inventoryApi.getChanges(params);
      setChanges(response.data.changes);
      setPagination({
        current: response.data.pagination.page,
        pageSize: response.data.pagination.pageSize,
        total: response.data.pagination.total
      });
    } catch (error) {
      console.error('获取库存变更记录失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const params = {};
      if (dateRange && dateRange.length === 2) {
        params.startDate = dateRange[0].format('YYYY-MM-DD');
        params.endDate = dateRange[1].format('YYYY-MM-DD');
      }
      const response = await inventoryApi.getStats(params);
      setStats(response.data);
    } catch (error) {
      console.error('获取统计失败:', error);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await productApi.getAll({ page: 1, pageSize: 1000 });
      setProducts(response.data.products);
    } catch (error) {
      console.error('获取商品列表失败:', error);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    fetchChanges();
    fetchStats();
  }, [selectedProduct, selectedType, dateRange]);

  const handleSearch = () => {
    fetchChanges(1, pagination.pageSize);
  };

  const handleReset = () => {
    setSelectedProduct(null);
    setSelectedType(null);
    setDateRange(null);
  };

  const getTypeInfo = (type) => {
    return CHANGE_TYPE_MAP[type] || { text: type, color: 'default', icon: null };
  };

  const columns = [
    {
      title: '时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 170,
      render: (time) => dayjs(time).format('YYYY-MM-DD HH:mm:ss')
    },
    {
      title: '商品',
      key: 'product',
      width: 180,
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
      width: 120,
      render: (type) => {
        const info = getTypeInfo(type);
        return (
          <Tag color={info.color} icon={info.icon}>
            {info.text}
          </Tag>
        );
      }
    },
    {
      title: '变更数量',
      key: 'quantity',
      width: 100,
      render: (_, record) => (
        <Text style={{ 
          color: record.quantity > 0 ? '#52c41a' : '#ff4d4f',
          fontWeight: 'bold',
          fontSize: 14
        }}>
          {record.quantity > 0 ? '+' : ''}{record.quantity}
        </Text>
      )
    },
    {
      title: '变更前库存',
      dataIndex: 'previous_inventory',
      key: 'previous_inventory',
      width: 120,
      render: (qty, record) => `${qty} ${record.unit || ''}`
    },
    {
      title: '变更后库存',
      dataIndex: 'new_inventory',
      key: 'new_inventory',
      width: 120,
      render: (qty, record) => (
        <Text strong>{qty} {record.unit || ''}</Text>
      )
    },
    {
      title: '原因',
      dataIndex: 'reason',
      key: 'reason',
      width: 180,
      render: (reason) => reason || '-'
    },
    {
      title: '操作人',
      dataIndex: 'operator',
      key: 'operator',
      width: 100
    },
    {
      title: '关联单号',
      dataIndex: 'reference_id',
      key: 'reference_id',
      width: 130,
      render: (ref) => ref || '-'
    }
  ];

  return (
    <div>
      <Title level={3}>库存变更记录</Title>
      
      {stats && (
        <Card style={{ marginBottom: 16 }}>
          <Row gutter={16}>
            <Col span={6}>
              <Statistic
                title="总入库量"
                value={stats.summary.totalInbound}
                valueStyle={{ color: '#52c41a' }}
                prefix={<InboxOutlined />}
              />
            </Col>
            <Col span={6}>
              <Statistic
                title="总出库量"
                value={stats.summary.totalOutbound}
                valueStyle={{ color: '#ff4d4f' }}
                prefix={<Outlined />}
              />
            </Col>
            <Col span={6}>
              <Statistic
                title="净变化"
                value={stats.summary.netChange}
                valueStyle={{ 
                  color: stats.summary.netChange >= 0 ? '#52c41a' : '#ff4d4f' 
                }}
                prefix={stats.summary.netChange >= 0 ? '+' : ''}
              />
            </Col>
            <Col span={6}>
              <Statistic
                title="变更次数"
                value={pagination.total}
                prefix={<EditOutlined />}
              />
            </Col>
          </Row>
        </Card>
      )}

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            placeholder="选择商品"
            value={selectedProduct}
            onChange={setSelectedProduct}
            style={{ width: 250 }}
            showSearch
            optionFilterProp="children"
            allowClear
          >
            {products.map((p) => (
              <Option key={p.id} value={p.id}>
                [{p.sku}] {p.name}
              </Option>
            ))}
          </Select>
          
          <RangePicker
            value={dateRange}
            onChange={setDateRange}
            placeholder={['开始日期', '结束日期']}
          />
          
          <Button
            type="primary"
            icon={<SearchOutlined />}
            onClick={handleSearch}
          >
            查询
          </Button>
          
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              handleReset();
              fetchChanges();
              fetchStats();
            }}
          >
            重置
          </Button>
        </Space>
      </Card>

      <Table
        columns={columns}
        dataSource={changes}
        rowKey="id"
        loading={loading}
        pagination={{
          ...pagination,
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条记录`,
          onChange: (page, pageSize) => fetchChanges(page, pageSize)
        }}
        scroll={{ x: 1600 }}
      />

      <Card title="变更类型说明" style={{ marginTop: 16 }}>
        <Descriptions column={3} bordered size="small">
          <Descriptions.Item label="入库">
            <Tag color="green">入库</Tag> - 常规入库操作
          </Descriptions.Item>
          <Descriptions.Item label="出库">
            <Tag color="red">出库</Tag> - 常规出库操作
          </Descriptions.Item>
          <Descriptions.Item label="库存调整">
            <Tag color="blue">库存调整</Tag> - 管理员手动调整库存
          </Descriptions.Item>
          <Descriptions.Item label="采购到货">
            <Tag color="purple">采购到货</Tag> - 采购单确认收货时自动生成
          </Descriptions.Item>
          <Descriptions.Item label="退货入库">
            <Tag color="cyan">退货入库</Tag> - 客户退货入库
          </Descriptions.Item>
          <Descriptions.Item label="报损出库">
            <Tag color="volcano">报损出库</Tag> - 商品损坏报损
          </Descriptions.Item>
        </Descriptions>
      </Card>
    </div>
  );
}

export default InventoryChanges;

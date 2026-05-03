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
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  message,
  Descriptions,
  Popconfirm,
  Drawer
} from 'antd';
import {
  ReloadOutlined,
  PlusOutlined,
  EyeOutlined,
  CheckOutlined,
  InboxOutlined,
  CloseOutlined
} from '@ant-design/icons';
import { purchaseOrderApi, productApi } from '../services/api';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;

const STATUS_MAP = {
  pending: { text: '待确认', color: 'warning' },
  confirmed: { text: '已确认', color: 'processing' },
  in_transit: { text: '运输中', color: 'purple' },
  delivered: { text: '已完成', color: 'success' },
  cancelled: { text: '已取消', color: 'error' }
};

function PurchaseOrders() {
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({});
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [selectedStatus, setSelectedStatus] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [products, setProducts] = useState([]);
  const [form] = Form.useForm();

  const fetchOrders = async (page = 1, pageSize = 10) => {
    try {
      setLoading(true);
      const params = {
        page,
        pageSize,
        ...(selectedStatus && { status: selectedStatus })
      };
      const response = await purchaseOrderApi.getAll(params);
      setOrders(response.data.orders);
      setPagination({
        current: response.data.pagination.page,
        pageSize: response.data.pagination.pageSize,
        total: response.data.pagination.total
      });
    } catch (error) {
      message.error('获取采购单列表失败: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await purchaseOrderApi.getStats();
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
    fetchOrders();
    fetchStats();
    fetchProducts();
  }, []);

  useEffect(() => {
    fetchOrders(pagination.current, pagination.pageSize);
  }, [selectedStatus]);

  const handleStatusChange = (status) => {
    setSelectedStatus(status);
  };

  const handleAdd = () => {
    form.resetFields();
    setModalVisible(true);
  };

  const handleViewDetail = (record) => {
    setSelectedOrder(record);
    setDetailDrawerVisible(true);
  };

  const handleModalSubmit = async () => {
    try {
      const values = await form.validateFields();
      
      const submitData = {
        productId: values.productId,
        supplier: values.supplier,
        quantity: values.quantity,
        unitPrice: values.unitPrice,
        expectedArrivalDate: values.expectedArrivalDate ? values.expectedArrivalDate.format('YYYY-MM-DD') : null
      };

      await purchaseOrderApi.create(submitData);
      message.success('采购单创建成功');
      setModalVisible(false);
      fetchOrders(pagination.current, pagination.pageSize);
      fetchStats();
    } catch (error) {
      if (error.errorFields) {
        return;
      }
      message.error('创建失败: ' + error.message);
    }
  };

  const handleConfirm = async (id) => {
    try {
      await purchaseOrderApi.confirm(id, { operator: 'admin' });
      message.success('采购单确认成功');
      fetchOrders(pagination.current, pagination.pageSize);
      fetchStats();
    } catch (error) {
      message.error('确认失败: ' + error.message);
    }
  };

  const handleReceive = async (id) => {
    try {
      await purchaseOrderApi.receive(id, { operator: 'admin' });
      message.success('采购单收货成功，库存已更新');
      fetchOrders(pagination.current, pagination.pageSize);
      fetchStats();
    } catch (error) {
      message.error('收货失败: ' + error.message);
    }
  };

  const handleCancel = async (id) => {
    try {
      await purchaseOrderApi.cancel(id, { operator: 'admin' });
      message.success('采购单已取消');
      fetchOrders(pagination.current, pagination.pageSize);
      fetchStats();
    } catch (error) {
      message.error('取消失败: ' + error.message);
    }
  };

  const handleProductChange = (productId) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      form.setFieldsValue({
        supplier: product.supplier,
        unitPrice: product.price
      });
    }
  };

  const getStatusTag = (status) => {
    const config = STATUS_MAP[status] || STATUS_MAP.pending;
    return <Tag color={config.color}>{config.text}</Tag>;
  };

  const columns = [
    {
      title: '采购单号',
      dataIndex: 'order_number',
      key: 'order_number',
      width: 140,
      render: (text) => <Text strong>{text}</Text>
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
      title: '供应商',
      dataIndex: 'supplier',
      key: 'supplier',
      width: 120
    },
    {
      title: '数量',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 80,
      render: (qty, record) => `${qty} ${record.unit || ''}`
    },
    {
      title: '单价',
      dataIndex: 'unit_price',
      key: 'unit_price',
      width: 100,
      render: (price) => price ? `¥${price}` : '-'
    },
    {
      title: '总金额',
      dataIndex: 'total_amount',
      key: 'total_amount',
      width: 120,
      render: (amount) => <Text strong>¥{amount || 0}</Text>
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => getStatusTag(status)
    },
    {
      title: '预计到货',
      dataIndex: 'expected_arrival_date',
      key: 'expected_arrival_date',
      width: 110,
      render: (date) => date || '-'
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 160,
      render: (time) => dayjs(time).format('YYYY-MM-DD HH:mm')
    },
    {
      title: '操作',
      key: 'action',
      width: 250,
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
          
          {record.status === 'pending' && (
            <Popconfirm
              title="确定要确认这个采购单吗？"
              onConfirm={() => handleConfirm(record.id)}
              okText="确定"
              cancelText="取消"
            >
              <Button
                icon={<CheckOutlined />}
                size="small"
                type="primary"
              >
                确认
              </Button>
            </Popconfirm>
          )}
          
          {(record.status === 'confirmed' || record.status === 'in_transit') && (
            <Popconfirm
              title="确定要确认收货吗？收货后库存将自动增加。"
              onConfirm={() => handleReceive(record.id)}
              okText="确定"
              cancelText="取消"
            >
              <Button
                icon={<InboxOutlined />}
                size="small"
                type="primary"
              >
                收货
              </Button>
            </Popconfirm>
          )}
          
          {record.status !== 'delivered' && record.status !== 'cancelled' && (
            <Popconfirm
              title="确定要取消这个采购单吗？"
              onConfirm={() => handleCancel(record.id)}
              okText="确定"
              cancelText="取消"
            >
              <Button
                icon={<CloseOutlined />}
                size="small"
                danger
              >
                取消
              </Button>
            </Popconfirm>
          )}
        </Space>
      )
    }
  ];

  const statusOptions = [
    { value: null, label: '全部' },
    { value: 'pending', label: '待确认' },
    { value: 'confirmed', label: '已确认' },
    { value: 'in_transit', label: '运输中' },
    { value: 'delivered', label: '已完成' },
    { value: 'cancelled', label: '已取消' }
  ];

  return (
    <div>
      <Title level={3}>采购单管理</Title>
      
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col span={4}>
            <Statistic
              title="采购单总数"
              value={stats.total || 0}
              prefix={<EyeOutlined />}
            />
          </Col>
          <Col span={4}>
            <Statistic
              title="待确认"
              value={stats.pending?.count || 0}
              valueStyle={{ color: '#faad14' }}
            />
          </Col>
          <Col span={4}>
            <Statistic
              title="已确认"
              value={stats.confirmed?.count || 0}
              valueStyle={{ color: '#1890ff' }}
            />
          </Col>
          <Col span={4}>
            <Statistic
              title="已完成"
              value={stats.delivered?.count || 0}
              valueStyle={{ color: '#52c41a' }}
            />
          </Col>
          <Col span={4}>
            <Statistic
              title="已取消"
              value={stats.cancelled?.count || 0}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Col>
          <Col span={4}>
            <Statistic
              title="待处理金额"
              value={((stats.pending?.total_amount || 0) + (stats.confirmed?.total_amount || 0))}
              prefix="¥"
              precision={2}
              valueStyle={{ color: '#fa8c16' }}
            />
          </Col>
        </Row>
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <Space>
          <Select
            placeholder="选择状态"
            value={selectedStatus}
            onChange={handleStatusChange}
            style={{ width: 150 }}
            allowClear
          >
            {statusOptions.map((opt) => (
              <Option key={opt.value || 'all'} value={opt.value}>{opt.label}</Option>
            ))}
          </Select>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              fetchOrders();
              fetchStats();
            }}
            loading={loading}
          >
            刷新
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleAdd}
          >
            新建采购单
          </Button>
        </Space>
      </Card>

      <Table
        columns={columns}
        dataSource={orders}
        rowKey="id"
        loading={loading}
        pagination={{
          ...pagination,
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条记录`,
          onChange: (page, pageSize) => fetchOrders(page, pageSize)
        }}
        scroll={{ x: 1600 }}
      />

      <Modal
        title="新建采购单"
        open={modalVisible}
        onOk={handleModalSubmit}
        onCancel={() => setModalVisible(false)}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="productId"
            label="商品"
            rules={[{ required: true, message: '请选择商品' }]}
          >
            <Select
              placeholder="请选择商品"
              onChange={handleProductChange}
              showSearch
              optionFilterProp="children"
            >
              {products.map((p) => (
                <Option key={p.id} value={p.id}>
                  [{p.sku}] {p.name} (库存: {p.inventory})
                </Option>
              ))}
            </Select>
          </Form.Item>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="supplier"
                label="供应商"
              >
                <Input placeholder="请输入供应商" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="quantity"
                label="采购数量"
                rules={[{ required: true, message: '请输入采购数量' }]}
              >
                <InputNumber min={1} style={{ width: '100%' }} placeholder="请输入采购数量" />
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="unitPrice"
                label="单价"
              >
                <InputNumber
                  min={0}
                  precision={2}
                  style={{ width: '100%' }}
                  placeholder="请输入单价"
                  prefix="¥"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="expectedArrivalDate"
                label="预计到货日期"
              >
                <DatePicker style={{ width: '100%' }} placeholder="请选择预计到货日期" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Drawer
        title="采购单详情"
        open={detailDrawerVisible}
        onClose={() => setDetailDrawerVisible(false)}
        width={500}
      >
        {selectedOrder && (
          <Descriptions column={1} bordered>
            <Descriptions.Item label="采购单号">
              <Text strong>{selectedOrder.order_number}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="商品">
              [{selectedOrder.sku}] {selectedOrder.product_name}
            </Descriptions.Item>
            <Descriptions.Item label="供应商">{selectedOrder.supplier || '-'}</Descriptions.Item>
            <Descriptions.Item label="采购数量">
              {selectedOrder.quantity} {selectedOrder.unit || ''}
            </Descriptions.Item>
            <Descriptions.Item label="单价">
              {selectedOrder.unit_price ? `¥${selectedOrder.unit_price}` : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="总金额">
              <Text strong style={{ fontSize: 18 }}>¥{selectedOrder.total_amount || 0}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="状态">
              {getStatusTag(selectedOrder.status)}
            </Descriptions.Item>
            <Descriptions.Item label="预计到货日期">
              {selectedOrder.expected_arrival_date || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="实际到货日期">
              {selectedOrder.actual_arrival_date || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {dayjs(selectedOrder.created_at).format('YYYY-MM-DD HH:mm:ss')}
            </Descriptions.Item>
            <Descriptions.Item label="更新时间">
              {dayjs(selectedOrder.updated_at).format('YYYY-MM-DD HH:mm:ss')}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Drawer>
    </div>
  );
}

export default PurchaseOrders;

import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Input,
  Space,
  Modal,
  Form,
  InputNumber,
  Select,
  Popconfirm,
  message,
  Tag,
  Card,
  Typography,
  Descriptions,
  Drawer
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  ReloadOutlined,
  InboxOutlined,
  Outlined
} from '@ant-design/icons';
import { productApi, inventoryApi } from '../services/api';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;

function Products() {
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [categories, setCategories] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form] = Form.useForm();
  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [inventoryModalVisible, setInventoryModalVisible] = useState(false);
  const [inventoryAction, setInventoryAction] = useState('adjust');
  const [inventoryForm] = Form.useForm();

  const fetchProducts = async (page = 1, pageSize = 10) => {
    try {
      setLoading(true);
      const params = {
        page,
        pageSize,
        ...(searchText && { search: searchText }),
        ...(selectedCategory && { category: selectedCategory })
      };
      const response = await productApi.getAll(params);
      setProducts(response.data.products);
      setPagination({
        current: response.data.pagination.page,
        pageSize: response.data.pagination.pageSize,
        total: response.data.pagination.total
      });
    } catch (error) {
      message.error('获取商品列表失败: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await productApi.getCategories();
      setCategories(response.data);
    } catch (error) {
      console.error('获取分类失败:', error);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    fetchProducts(pagination.current, pagination.pageSize);
  }, [searchText, selectedCategory]);

  const handleSearch = () => {
    fetchProducts(1, pagination.pageSize);
  };

  const handleReset = () => {
    setSearchText('');
    setSelectedCategory(null);
    fetchProducts(1, pagination.pageSize);
  };

  const handleAdd = () => {
    setEditingProduct(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record) => {
    setEditingProduct(record);
    form.setFieldsValue({
      sku: record.sku,
      name: record.name,
      category: record.category,
      inventory: record.inventory,
      daily_sales: record.daily_sales,
      safety_stock: record.safety_stock,
      supplier: record.supplier,
      purchase_cycle: record.purchase_cycle,
      unit: record.unit,
      price: record.price
    });
    setModalVisible(true);
  };

  const handleDelete = async (id) => {
    try {
      await productApi.delete(id);
      message.success('删除成功');
      fetchProducts(pagination.current, pagination.pageSize);
    } catch (error) {
      message.error('删除失败: ' + error.message);
    }
  };

  const handleModalSubmit = async () => {
    try {
      const values = await form.validateFields();
      
      if (editingProduct) {
        await productApi.update(editingProduct.id, values);
        message.success('更新成功');
      } else {
        await productApi.create(values);
        message.success('创建成功');
      }
      
      setModalVisible(false);
      fetchProducts(pagination.current, pagination.pageSize);
    } catch (error) {
      if (error.errorFields) {
        return;
      }
      message.error('操作失败: ' + error.message);
    }
  };

  const handleViewDetail = (record) => {
    setSelectedProduct(record);
    setDetailDrawerVisible(true);
  };

  const handleInventoryAction = (record, action) => {
    setSelectedProduct(record);
    setInventoryAction(action);
    inventoryForm.resetFields();
    inventoryForm.setFieldsValue({
      currentInventory: record.inventory,
      quantity: 0,
      reason: ''
    });
    setInventoryModalVisible(true);
  };

  const handleInventorySubmit = async () => {
    try {
      const values = await inventoryForm.validateFields();
      
      let apiCall;
      if (inventoryAction === 'adjust') {
        apiCall = inventoryApi.adjust({
          productId: selectedProduct.id,
          newInventory: values.newInventory,
          reason: values.reason || '库存调整',
          operator: 'admin'
        });
      } else if (inventoryAction === 'inbound') {
        apiCall = inventoryApi.inbound({
          productId: selectedProduct.id,
          quantity: values.quantity,
          reason: values.reason || '入库',
          operator: 'admin'
        });
      } else {
        apiCall = inventoryApi.outbound({
          productId: selectedProduct.id,
          quantity: values.quantity,
          reason: values.reason || '出库',
          operator: 'admin'
        });
      }

      await apiCall;
      message.success('库存操作成功');
      setInventoryModalVisible(false);
      fetchProducts(pagination.current, pagination.pageSize);
    } catch (error) {
      if (error.errorFields) {
        return;
      }
      message.error('操作失败: ' + error.message);
    }
  };

  const getInventoryStatus = (record) => {
    if (record.inventory <= record.safety_stock) {
      return <Tag color="red">库存不足</Tag>;
    }
    return <Tag color="green">正常</Tag>;
  };

  const columns = [
    {
      title: 'SKU',
      dataIndex: 'sku',
      key: 'sku',
      width: 120
    },
    {
      title: '商品名称',
      dataIndex: 'name',
      key: 'name',
      width: 150
    },
    {
      title: '分类',
      dataIndex: 'category',
      key: 'category',
      width: 100
    },
    {
      title: '当前库存',
      dataIndex: 'inventory',
      key: 'inventory',
      width: 100,
      render: (inventory, record) => (
        <Text className={inventory <= record.safety_stock ? 'inventory-low' : 'inventory-normal'}>
          {inventory}
        </Text>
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
      title: '供应商',
      dataIndex: 'supplier',
      key: 'supplier',
      width: 120
    },
    {
      title: '采购周期(天)',
      dataIndex: 'purchase_cycle',
      key: 'purchase_cycle',
      width: 120
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (_, record) => getInventoryStatus(record)
    },
    {
      title: '操作',
      key: 'action',
      width: 280,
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
        <Button
          icon={<EditOutlined />}
          size="small"
          onClick={() => handleEdit(record)}
        >
          编辑
        </Button>
        <Button
          icon={<InboxOutlined />}
          size="small"
          type="primary"
          onClick={() => handleInventoryAction(record, 'inbound')}
        >
          入库
        </Button>
        <Button
          icon={<Outlined />}
          size="small"
          onClick={() => handleInventoryAction(record, 'outbound')}
        >
          出库
        </Button>
        <Popconfirm
          title="确定要删除这个商品吗？"
          onConfirm={() => handleDelete(record.id)}
          okText="确定"
          cancelText="取消"
        >
          <Button icon={<DeleteOutlined />} size="small" danger>
            删除
          </Button>
        </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <div>
      <Title level={3}>商品管理</Title>
      
      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Input
            placeholder="搜索SKU、名称或供应商"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: 250 }}
            prefix={<SearchOutlined />}
            onPressEnter={handleSearch}
          />
          <Select
            placeholder="选择分类"
            value={selectedCategory}
            onChange={setSelectedCategory}
            style={{ width: 150 }}
            allowClear
          >
            {categories.map((cat) => (
              <Option key={cat} value={cat}>{cat}</Option>
            ))}
          </Select>
          <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>
            搜索
          </Button>
          <Button icon={<ReloadOutlined />} onClick={handleReset}>
            重置
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            新增商品
          </Button>
        </Space>
      </Card>

      <Table
        columns={columns}
        dataSource={products}
        rowKey="id"
        loading={loading}
        pagination={{
          ...pagination,
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条记录`,
          onChange: (page, pageSize) => fetchProducts(page, pageSize)
        }}
        scroll={{ x: 1300 }}
      />

      <Modal
        title={editingProduct ? '编辑商品' : '新增商品'}
        open={modalVisible}
        onOk={handleModalSubmit}
        onCancel={() => setModalVisible(false)}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="sku"
                label="SKU"
                rules={[{ required: true, message: '请输入SKU' }]}
              >
                <Input placeholder="请输入商品SKU" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="name"
                label="商品名称"
                rules={[{ required: true, message: '请输入商品名称' }]}
              >
                <Input placeholder="请输入商品名称" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="category" label="分类">
                <Input placeholder="请输入商品分类" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="supplier" label="供应商">
                <Input placeholder="请输入供应商" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="inventory"
                label="当前库存"
                initialValue={0}
              >
                <InputNumber min={0} style={{ width: '100%' }} placeholder="库存数量" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="daily_sales"
                label="日均销量"
                initialValue={0}
              >
                <InputNumber min={0} step={0.1} style={{ width: '100%' }} placeholder="日均销量" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="safety_stock"
                label="安全库存"
                initialValue={0}
              >
                <InputNumber min={0} style={{ width: '100%' }} placeholder="安全库存" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="purchase_cycle"
                label="采购周期(天)"
                initialValue={7}
              >
                <InputNumber min={1} style={{ width: '100%' }} placeholder="采购周期" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="unit" label="单位">
                <Input placeholder="如: 台、个、件" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="price" label="单价">
                <InputNumber min={0} precision={2} style={{ width: '100%' }} placeholder="采购单价" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Drawer
        title="商品详情"
        open={detailDrawerVisible}
        onClose={() => setDetailDrawerVisible(false)}
        width={600}
      >
        {selectedProduct && (
          <Descriptions column={1} bordered>
            <Descriptions.Item label="SKU">{selectedProduct.sku}</Descriptions.Item>
            <Descriptions.Item label="商品名称">{selectedProduct.name}</Descriptions.Item>
            <Descriptions.Item label="分类">{selectedProduct.category || '-'}</Descriptions.Item>
            <Descriptions.Item label="当前库存">
              <Text className={selectedProduct.inventory <= selectedProduct.safety_stock ? 'inventory-low' : 'inventory-normal'}>
                {selectedProduct.inventory} {selectedProduct.unit || ''}
              </Text>
            </Descriptions.Item>
            <Descriptions.Item label="日均销量">{selectedProduct.daily_sales}</Descriptions.Item>
            <Descriptions.Item label="安全库存">{selectedProduct.safety_stock}</Descriptions.Item>
            <Descriptions.Item label="供应商">{selectedProduct.supplier || '-'}</Descriptions.Item>
            <Descriptions.Item label="采购周期">{selectedProduct.purchase_cycle} 天</Descriptions.Item>
            <Descriptions.Item label="单价">{selectedProduct.price ? `¥${selectedProduct.price}` : '-'}</Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {dayjs(selectedProduct.created_at).format('YYYY-MM-DD HH:mm:ss')}
            </Descriptions.Item>
            <Descriptions.Item label="更新时间">
              {dayjs(selectedProduct.updated_at).format('YYYY-MM-DD HH:mm:ss')}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Drawer>

      <Modal
        title={
          inventoryAction === 'inbound' ? '入库' :
          inventoryAction === 'outbound' ? '出库' : '库存调整'
        }
        open={inventoryModalVisible}
        onOk={handleInventorySubmit}
        onCancel={() => setInventoryModalVisible(false)}
      >
        <Form form={inventoryForm} layout="vertical">
          <Form.Item label="当前库存">
            <InputNumber
              value={selectedProduct?.inventory}
              disabled
              style={{ width: '100%' }}
            />
          </Form.Item>
          
          {inventoryAction === 'adjust' ? (
            <Form.Item
              name="newInventory"
              label="新库存数量"
              rules={[{ required: true, message: '请输入新的库存数量' }]}
            >
              <InputNumber min={0} style={{ width: '100%' }} placeholder="请输入新的库存数量" />
            </Form.Item>
          ) : (
            <Form.Item
              name="quantity"
              label={inventoryAction === 'inbound' ? '入库数量' : '出库数量'}
              rules={[{ required: true, message: '请输入数量' }]}
            >
              <InputNumber min={1} style={{ width: '100%' }} placeholder="请输入数量" />
            </Form.Item>
          )}
          
          <Form.Item name="reason" label="原因">
            <Input.TextArea rows={3} placeholder="请输入原因（可选）" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default Products;

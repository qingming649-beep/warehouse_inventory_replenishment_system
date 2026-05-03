import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Layout, Menu, theme } from 'antd';
import {
  DashboardOutlined,
  ShoppingOutlined,
  ReloadOutlined,
  ShoppingCartOutlined,
  HistoryOutlined
} from '@ant-design/icons';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Replenishment from './pages/Replenishment';
import PurchaseOrders from './pages/PurchaseOrders';
import InventoryChanges from './pages/InventoryChanges';

const { Header, Sider, Content } = Layout;

const menuItems = [
  {
    key: '/',
    icon: <DashboardOutlined />,
    label: <Link to="/">仪表板</Link>
  },
  {
    key: '/products',
    icon: <ShoppingOutlined />,
    label: <Link to="/products">商品管理</Link>
  },
  {
    key: '/replenishment',
    icon: <ReloadOutlined />,
    label: <Link to="/replenishment">补货建议</Link>
  },
  {
    key: '/purchase-orders',
    icon: <ShoppingCartOutlined />,
    label: <Link to="/purchase-orders">采购单管理</Link>
  },
  {
    key: '/inventory-changes',
    icon: <HistoryOutlined />,
    label: <Link to="/inventory-changes">库存变更记录</Link>
  }
];

function AppLayout() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const {
    token: { colorBgContainer, borderRadiusLG }
  } = theme.useToken();

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={(value) => setCollapsed(value)}
      >
        <div style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white',
          fontSize: collapsed ? 14 : 18,
          fontWeight: 'bold'
        }}>
          {collapsed ? '库存' : '库存补货系统'}
        </div>
        <Menu
          theme="dark"
          selectedKeys={[location.pathname]}
          mode="inline"
          items={menuItems}
        />
      </Sider>
      <Layout>
        <Header style={{ 
          padding: '0 24px', 
          background: colorBgContainer,
          display: 'flex',
          alignItems: 'center'
        }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>仓库库存补货管理系统</h2>
        </Header>
        <Content
          style={{
            margin: '24px 16px',
            padding: 24,
            background: colorBgContainer,
            borderRadius: borderRadiusLG,
            minHeight: 280
          }}
        >
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/products" element={<Products />} />
            <Route path="/replenishment" element={<Replenishment />} />
            <Route path="/purchase-orders" element={<PurchaseOrders />} />
            <Route path="/inventory-changes" element={<InventoryChanges />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}

export default App;

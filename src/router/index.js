import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  { path: '/login', name: 'Login', component: () => import('@/views/auth/Login.vue'), meta: { guest: true } },
  { path: '/register', name: 'Register', component: () => import('@/views/auth/Register.vue'), meta: { guest: true } },
  { path: '/forgot-password', name: 'ForgotPassword', component: () => import('@/views/auth/ForgotPassword.vue'), meta: { guest: true } },
  {
    path: '/',
    component: () => import('@/components/layout/AppLayout.vue'),
    children: [
      { path: '', redirect: '/dashboard' },
      { path: 'dashboard', name: 'Dashboard', component: () => import('@/views/dashboard/Dashboard.vue') },
      { path: 'docs', name: 'Docs', component: () => import('@/views/docs/Docs.vue') },
      { path: 'shop', name: 'Shop', component: () => import('@/views/shop/Shop.vue') },
      { path: 'shop/:id', name: 'ShopCheckout', component: () => import('@/views/shop/ShopCheckout.vue') },
      { path: 'order/:tradeNo', name: 'OrderDetail', component: () => import('@/views/orders/OrderDetail.vue') },
      { path: 'subscription', name: 'Subscription', component: () => import('@/views/subscription/Subscription.vue') },
      { path: 'orders', name: 'Orders', component: () => import('@/views/orders/Orders.vue') },
      { path: 'servers', name: 'Servers', component: () => import('@/views/servers/Servers.vue') },
      { path: 'traffic', name: 'Traffic', component: () => import('@/views/traffic/Traffic.vue') },
      { path: 'wallet', name: 'Wallet', component: () => import('@/views/wallet/Wallet.vue') },
      { path: 'invite', name: 'Invite', component: () => import('@/views/invite/Invite.vue') },
      { path: 'tickets', name: 'Tickets', component: () => import('@/views/tickets/Tickets.vue') },
      { path: 'profile', name: 'Profile', component: () => import('@/views/profile/Profile.vue') },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior() {
    // 每次路由切换都从页面顶部开始，避免沿用上一个页面的滚动位置
    return { left: 0, top: 0 }
  },
})
router.beforeEach((to) => {
  const authData = localStorage.getItem('auth_data')
  if (!to.meta.guest && !authData) return { name: 'Login' }
  if (to.meta.guest && authData) return { name: 'Dashboard' }
})
export default router

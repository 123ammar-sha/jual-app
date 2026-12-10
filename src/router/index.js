import { createRouter, createWebHistory } from 'vue-router';
import StoreView from '../views/StoreView.vue';
import AboutView from '../views/AboutView.vue';
import DeliveryView from '../views/DeliveryView.vue';
import CartView from '../views/CartView.vue';
import CheckoutView from '../views/CheckoutView.vue';
import TicketView from '../views/TicketView.vue';

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior(to) {
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth' };
    }
    return { top: 0 };
  },
  routes: [
    { path: '/', name: 'store', component: StoreView },
    { path: '/about', name: 'about', component: AboutView },
    { path: '/delivery', name: 'delivery', component: DeliveryView },
    { path: '/cart', name: 'cart', component: CartView },
    { path: '/checkout', name: 'checkout', component: CheckoutView },
    { path: '/ticket/:orderCode', name: 'ticket', component: TicketView },
    {
      path: '/admin',
      name: 'admin',
      component: () => import('../views/AdminView.vue')
    }
  ]
});

export default router;

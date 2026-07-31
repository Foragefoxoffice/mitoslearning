import { createRazorpayOrder, verifyRazorpayPayment } from './api';

class PaymentService {
    async createOrder(plan, coupon) {
        return await createRazorpayOrder(plan.code, plan.priceId, coupon);
    }

    async verifyPayment({ orderId, paymentId, signature, planCode }) {
        return await verifyRazorpayPayment({ orderId, paymentId, signature, planCode });
    }
}

export default new PaymentService();

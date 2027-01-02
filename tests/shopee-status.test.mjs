import test from 'node:test';
import assert from 'node:assert/strict';
import { orderStatus,ORDER_STATUSES } from '../lib/shopee-status.mjs';
import { orderCancelled } from '../deployment/shopee-browser/order-status.mjs';
test('only three order statuses are displayed, with shipped distinct from to ship',()=>{
 assert.deepEqual(ORDER_STATUSES,['To ship','Shipped','Complete']);
 for(const status of ['To Ship','ที่ต้องจัดส่ง','เตรียมจัดส่ง'])assert.equal(orderStatus(status),'To ship');
 for(const status of ['Shipped','Shipping','Delivered','กำลังจัดส่ง','จัดส่งแล้ว','การจัดส่ง','จัดส่งสำเร็จแล้ว'])assert.equal(orderStatus(status),'Shipped');
 for(const status of ['Completed','Order Received','สำเร็จแล้ว'])assert.equal(orderStatus(status),'Complete');
 assert.equal(orderStatus('ผู้ซื้อได้รับสินค้าแล้ว โปรดทราบว่าผู้ซื้อสามารถยื่นคำขอคืนเงิน/คืนสินค้าได้จนถึง 2026-11-01'),'Complete');
 for(const status of ['Cancelled','Unpaid','Return/Refund','คืนสินค้า','ยกเลิก','Unknown',''])assert.equal(orderStatus(status),null);
});
test('received orders inside the return window are complete, and only final cancellations count as cancelled',()=>{
 assert.equal(orderStatus('Order Received, but buyer can raise return/refund until 2027-01-03'),'Complete');
 for(const status of ['Cancelled','ยกเลิกแล้ว'])assert.equal(orderCancelled(status),true);
 for(const status of ['Cancellation Requested','Return/Refund','Unpaid','To Ship','คืนสินค้า','',null])assert.equal(orderCancelled(status),false);
});

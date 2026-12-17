export enum UserRole {
  OWNER = 'owner',
  MANAGER = 'manager',
  CASHIER = 'cashier',
  WAITER = 'waiter',
  CHEF = 'chef',
  BARISTA = 'barista',
}

export enum TableStatus {
  AVAILABLE = 'available',
  OCCUPIED = 'occupied',
  RESERVED = 'reserved',
  DIRTY = 'dirty',
}

export enum OrderType {
  DINE_IN = 'dine_in',
  TAKEAWAY = 'takeaway',
  ONLINE = 'online',
  DELIVERY = 'delivery',
}

export enum OrderStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  PREPARING = 'preparing',
  READY = 'ready',
  SERVED = 'served',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum OrderPaymentStatus {
  UNPAID = 'unpaid',
  PARTIALLY_PAID = 'partially_paid',
  PAID = 'paid',
  REFUNDED = 'refunded',
}

export enum OrderInventoryStatus {
  PENDING = 'pending',
  CONSUMED = 'consumed',
  RELEASED = 'released',
}

export enum OrderItemStatus {
  QUEUED = 'queued',
  PREPARING = 'preparing',
  READY = 'ready',
  SERVED = 'served',
  VOIDED = 'voided',
}

export enum PrepStation {
  GRILL = 'grill',
  PANTRY = 'pantry',
  FRYER = 'fryer',
  BAR = 'bar',
  DESSERT = 'dessert',
  GENERAL = 'general',
}

/** @deprecated Use payment_methods catalog codes (string). */
export enum PaymentMethod {
  CASH = 'cash',
  CARD = 'card',
  MOBILE_WALLET = 'mobile_wallet',
  SPLIT = 'split',
}

export enum PaymentStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  FAILED = 'failed',
  REFUNDED = 'refunded',
}

export enum PurchaseOrderStatus {
  DRAFT = 'draft',
  SENT = 'sent',
  RECEIVED = 'received',
  CANCELLED = 'cancelled',
}

export enum StockMovementType {
  ADJUSTMENT = 'adjustment',
  PURCHASE_RECEIPT = 'purchase_receipt',
  SALE_CONSUMPTION = 'sale_consumption',
  WASTE = 'waste',
  REFUND_REVERSAL = 'refund_reversal',
}

export enum CashSessionStatus {
  OPEN = 'open',
  CLOSED = 'closed',
}

/** Restaurant fulfillment / payment pattern */
export enum OrderFlowMode {
  /** Order → kitchen → ready → serve → guest pays house */
  STANDARD = 'standard',
  /** Waiter float → waiter pays reception → kitchen → ready → serve (guest pays waiter offline) */
  WAITER_FLOAT = 'waiter_float',
}

export enum ReservationStatus {
  BOOKED = 'booked',
  SEATED = 'seated',
  CANCELLED = 'cancelled',
  NO_SHOW = 'no_show',
  COMPLETED = 'completed',
}

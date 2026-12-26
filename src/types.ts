export type AppMode = 'customer' | 'admin';

export type CustomerTab = 'home' | 'categories' | 'search' | 'cart' | 'orders' | 'profile';

export type AdminTab = 'overview' | 'products' | 'sellers' | 'orders' | 'refunds' | 'finance' | 'categories';

export type City = 'Hargeisa' | 'Borama' | 'Burco';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Ready for pickup'
  | 'Picked up'
  | 'On the way'
  | 'Delivered'
  | 'Completed'
  | 'Cancelled';

export type EscrowStatus = 'Held' | 'Released' | 'Refunded';

export type RefundStatus = 'None' | 'Requested' | 'Refunded' | 'Rejected';

export type RefundRequestStatus = 'Pending' | 'Refunded' | 'Rejected';

export type PaymentMethod = 'Mobile Money (Zaad / eDahab)' | 'Cash on Delivery';

export type ProductStatus = 'Available' | 'Out of Stock';

export type ProductVisualKey =
  | 'jeans'
  | 'charger'
  | 'shoes'
  | 'kettle'
  | 'jewellery'
  | 'dates'
  | 'perfume'
  | 'notebook'
  | 'drill'
  | 'toys'
  | 'shirt'
  | 'headphones';

export interface Category {
  id: string;
  name: string;
  shortName: string;
  description: string;
  commissionOverride?: number; // Optional percentage override (e.g. 8 means 8%)
}

export interface Seller {
  id: string;
  ownerName: string;
  shopName: string;
  phone: string;
  city: City;
  address: string;
  joinedAt: string;
  verified: boolean;
  shopImageUrl?: string;
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  comparisonGroupId?: string;
  comparisonGroupLabel?: string;
  description: string;
  imageUrl?: string;
  visualKey?: ProductVisualKey;
  retailPrice: number;
  wholesalePrice?: number;
  wholesaleMinQty?: number;
  originalPrice?: number; // For special offer strikethrough
  stock: number;
  sellerId: string;
  location: City;
  status: ProductStatus;
  hidden: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  isSpecialOffer: boolean;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  productName: string;
  sellerId: string;
  shopName: string;
  categoryId: string;
  quantity: number;
  unitPrice: number;
  isWholesaleApplied: boolean;
  lineTotal: number;
  commissionRate: number;
  commissionAmount: number;
  sellerNet: number;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  city: City;
  vehicle: string;
}

export interface Order {
  id: string;
  orderCode?: string;
  userId?: string;
  customerName: string;
  customerPhone: string;
  city: City;
  deliveryAddress: string;
  deliveryInstructions: string;
  paymentMethod: PaymentMethod;
  mobileProvider?: 'Zaad' | 'eDahab';
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  status: OrderStatus;
  escrowStatus: EscrowStatus;
  refundStatus?: RefundStatus;
  refundReason?: string;
  refundRequestedAt?: string;
  refundedAt?: string;
  driverId?: string;
  createdAt: string;
  updatedAt: string;
  payoutStatus: 'Pending' | 'Ready' | 'Paid' | 'Refunded';
}

export interface RefundRequest {
  id: string;
  orderId: string;
  orderCode?: string;
  customerId: string;
  reason: string;
  details: string;
  policyAccepted?: boolean;
  evidenceUrl?: string;
  returnFeeDeducted?: number;
  netRefundAmount?: number;
  status: RefundRequestStatus;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayoutRecord {
  id: string;
  sellerId: string;
  shopName: string;
  amount: number;
  method: string;
  reference: string;
  paidAt: string;
  orderIds: string[];
}

export interface SavedAddress {
  id: string;
  label: string;
  city: City;
  street: string;
  instructions: string;
}

export interface CustomerProfile {
  name: string;
  phone: string;
  email: string;
  defaultCity: City;
  addresses: SavedAddress[];
}

export interface MarketplaceState {
  categories: Category[];
  sellers: Seller[];
  products: Product[];
  drivers: Driver[];
  orders: Order[];
  payouts: PayoutRecord[];
  cart: CartItem[];
  defaultCommissionRate: number;
  deliveryFee: number;
  supportPhone: string;
  whatsappNumber: string;
  supportEmail?: string;
  returnShippingFee: number;
  customerProfile: CustomerProfile;
}

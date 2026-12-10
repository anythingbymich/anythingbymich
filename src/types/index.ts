export type Language = 'en' | 'id';

export type OrderStatus = 'pending' | 'in_production' | 'ready' | 'delivered' | 'received' | 'cancelled';
export type InvoiceStatus = 'unpaid' | 'partial' | 'paid' | 'void';

export type CollectionName =
  | 'ingredients'
  | 'recipes'
  | 'products'
  | 'customers'
  | 'orders'
  | 'invoices'
  | 'expenses'
  | 'todos';

export interface UserProfile {
  ownerId: string;
  businessName: string;
  ownerName?: string;
  email?: string;
  phone?: string;
  address?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
  invoiceNotes?: string;
  language: Language;
  taxRatePercent?: number;
  clientMutationId?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface Ingredient {
  id: string;
  ownerId: string;
  name: string;
  category?: string;
  unit: string;
  costPerUnit: number;
  stockQty: number;
  minStockQty: number;
  supplier?: string;
  clientMutationId?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface RecipeItem {
  ingredientId: string;
  ingredientName: string;
  quantity: number;
  unit: string;
  unitCost: number;
  lineCost: number;
}

export interface Recipe {
  id: string;
  ownerId: string;
  name: string;
  category?: string;
  yieldQty: number;
  yieldUnit: string;
  packagingCost?: number;
  laborCost?: number;
  overheadCost?: number;
  notes?: string;
  items: RecipeItem[];
  clientMutationId?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface Product {
  id: string;
  ownerId: string;
  sku?: string;
  name: string;
  category?: string;
  recipeId?: string;
  grams?: number;
  packagingCost?: number;
  unit?: string;
  unitCost: number;
  sellingPrice: number;
  stockQty?: number;
  minStockQty?: number;
  active: boolean;
  clientMutationId?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  clientMutationId?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface OrderLineItem {
  productId?: string;
  name: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  unitCost: number;
  lineTotal: number;
  lineCost: number;
}

export interface Order {
  id: string;
  ownerId: string;
  orderNumber: string;
  customerId?: string;
  customerName: string;
  orderDate: string; // YYYY-MM-DD in Asia/Jakarta
  dueDate?: string;  // YYYY-MM-DD in Asia/Jakarta
  dueTime?: string;  // HH:mm in Asia/Jakarta (WIB)
  status: OrderStatus;
  items: OrderLineItem[];
  subtotal?: number;
  discount?: number;
  taxAmount?: number;
  totalAmount: number;
  totalCost?: number;
  paidAmount: number;
  notes?: string;
  invoiceId?: string;
  clientMutationId?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface Invoice {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  orderId?: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string;   // YYYY-MM-DD
  status: InvoiceStatus;
  items: OrderLineItem[];
  subtotal?: number;
  discount?: number;
  taxAmount?: number;
  totalAmount: number;
  paidAmount: number;
  notes?: string;
  clientMutationId?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface Expense {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  category: string;
  description: string;
  amount: number;
  paymentMethod?: string;
  notes?: string;
  clientMutationId?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface TodoItem {
  id: string;
  ownerId: string;
  title: string;
  dueDate: string; // YYYY-MM-DD in Asia/Jakarta
  dueTime?: string; // HH:mm in Asia/Jakarta (WIB)
  completed: boolean;
  orderId?: string;
  notes?: string;
  clientMutationId?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface SyncQueueItem {
  queueId: string;
  userId: string;
  collection: CollectionName | 'profile';
  docId: string;
  operation: 'create' | 'update' | 'delete';
  payload?: Record<string, unknown>;
  clientMutationId: string;
  createdAtMs: number;
  retryCount: number;
  status: 'pending' | 'syncing' | 'failed';
  lastError?: string;
}

export type AppSection =
  | 'dashboard'
  | 'calendar'
  | 'recipes'
  | 'ingredients'
  | 'products'
  | 'orders'
  | 'invoices'
  | 'sales_reports'
  | 'expenses'
  | 'customers'
  | 'settings';

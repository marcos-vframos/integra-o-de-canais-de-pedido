export interface MenuItem {
  id: string
  code?: string
  name: string
  price: number
  category:
    | 'Carnes'
    | 'Frango'
    | 'Hot-Dog'
    | 'Gourmet'
    | 'Especial'
    | 'Combos'
    | 'Bebidas'
    | 'Complementos'
  active: boolean
  recipe?: { ingredientId: string; qty: number }[]
  created?: string
  updated?: string
}

export interface InventoryItem {
  id: string
  code?: string
  name: string
  unit: 'un' | 'porção' | 'fatia' | 'rolo' | 'g' | 'kg' | 'ml' | 'l'
  qty: number
  min: number
  group: 'Ingrediente' | 'Operacional'
  created?: string
  updated?: string
}

export interface OrderItem {
  notes?: string
  beverageFlavor?: string
  stockDeductions?: Record<string,number>
  itemId?: string
  name: string
  price: number
  qty: number
  removed?: string[]
  added?: { name: string; qty: number }[]
  gourmetFreeChoice?: 'catupiry' | 'cheddar' | 'none'
  breadChoice?: 'hamburguer' | 'frances'
  breadSurcharge?: number // valor adicional por unidade incorporado em price
}

export interface OrderRecord {
  id: string
  ticketNumber: number
  closureId?: string | null
  items: OrderItem[]
  subtotal?: number
  discount?: number
  deliveryFee?: number
  deliveryFeeRegion?: string
  deliveryRoute?: {distanceKm:number;durationMinutes:number;provider:string;traffic:string;calculatedAt:string}
  total: number
  paymentDetails?: {changeFor?:number;changeDue?:number;[key:string]:unknown}
  payment: 'Dinheiro' | 'Pix' | 'Cartão'
  status?: string
  origin?: 'balcao' | 'online'
  customerName?: string
  customerPhone?: string
  deliveryType?: 'retirada' | 'entrega'
  customerAddress?: string
  motoboyId?: string
  motoboyAssignedAt?: string | null
  motoboyName?: string
  invoiceRequested?: boolean
  invoiceDocument?: string
  invoiceStatus?: 'nao_solicitada' | 'pendente_emissao' | 'emitida' | 'erro'
  created?: string
  updated?: string
}

export interface ClosureRecord {
  id: string
  openedAt?: string
  closedAt: string
  dateLabel: string
  grossTotal: number
  discount: number
  netTotal: number
  byPayment: Record<string, number>
  ordersCount: number
  productBreakdown: { name: string; qty: number; total: number }[]
  byOriginCount?: Record<string, number>
  byOriginTotals?: Record<string, number>
  created?: string
  updated?: string
}

export interface CartLine {
  notes?: string
  beverageFlavor?: string
  cartLineId: string
  itemId: string
  qty: number
  removed: string[] // ingredient codes/ids
  added: { ingredientId: string; qty: number }[]
  gourmetFreeChoice?: 'catupiry' | 'cheddar' | 'none'
  breadChoice?: 'hamburguer' | 'frances'
}

export interface CounterDelivery {
  changeFor?:string
  deliveryLat?:number
  deliveryLng?:number
  customerStreet?:string
  customerCep?:string
  customerHouseNumber?:string
  customerReference?:string
  deliveryAddressStatus?:'pending'|'ready'|'error'
  deliveryFeeRegion?:string
  deliveryType:'retirada'|'entrega'
  customerName:string
  customerPhone:string
  customerAddress:string
}



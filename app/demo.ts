export type Supplier = { id: string; name: string; active: boolean };
export type Product = Supplier & { supplier_id: string };
export type Order = {
  id: string;
  supplier_id: string;
  status: string;
  sent_at: string | null;
  closed_at: string | null;
};
export type Item = { order_id: string; product_id: string; name: string; quantity: number };
export type Planilla = { suppliers: Supplier[]; products: Product[]; orders: Order[]; items: Item[] };

export function exampleData(): Planilla {
  return {
    suppliers: [
      { id: 'sur', name: 'Distribuidora del Sur', active: true },
      { id: 'valle', name: 'Bodega del Valle', active: true },
    ],
    products: [
      { id: 'agua', name: 'Agua mineral 1,5 L', supplier_id: 'sur', active: true },
      { id: 'soda', name: 'Soda 2 L', supplier_id: 'sur', active: true },
      { id: 'cola', name: 'Gaseosa cola 1,5 L', supplier_id: 'sur', active: true },
      { id: 'tonica', name: 'Tónica 1 L', supplier_id: 'sur', active: true },
      { id: 'malbec', name: 'Malbec 750 ml', supplier_id: 'valle', active: true },
      { id: 'chardonnay', name: 'Chardonnay 750 ml', supplier_id: 'valle', active: true },
    ],
    orders: [{ id: 'pedido-0', supplier_id: 'sur', status: 'no visto', sent_at: null, closed_at: null }],
    items: [{ order_id: 'pedido-0', product_id: 'agua', name: 'Agua mineral 1,5 L', quantity: 6 }],
  };
}

export type Command =
  | { type: 'item'; supplier: string; product: string; quantity: number; delta: boolean }
  | { type: 'order'; supplier: string; action: 'enviar' | 'visto' | 'no visto' | 'pedido' }
  | { type: 'add'; supplier: string | null; name: string }
  | { type: 'edit'; table: 'products' | 'suppliers'; id: string; changes: Partial<Pick<Supplier, 'name' | 'active'>> };

// El modo demo no usa la red, credenciales ni almacenamiento compartido.
export function applyDemo(data: Planilla, role: string, cmd: Command, now: string): Planilla {
  if (cmd.type === 'add') {
    const name = cmd.name.trim();
    if (!name) return data;
    if (cmd.supplier === null) {
      const supplier = { id: 'proveedor-' + data.suppliers.length, name, active: true };
      return { ...data, suppliers: [...data.suppliers, supplier] };
    }
    if (!data.suppliers.some(s => s.id === cmd.supplier && s.active)) return data;
    const product = { id: 'producto-' + data.products.length, name, active: true, supplier_id: cmd.supplier };
    return { ...data, products: [...data.products, product] };
  }

  if (cmd.type === 'edit') {
    const edit = <T extends Supplier>(row: T): T => row.id === cmd.id ? { ...row, ...cmd.changes } : row;
    return cmd.table === 'products'
      ? { ...data, products: data.products.map(edit) }
      : { ...data, suppliers: data.suppliers.map(edit) };
  }

  const current = data.orders.find(o => o.supplier_id === cmd.supplier && o.status !== 'pedido');
  if (cmd.type === 'order') {
    if (!current) return data;
    const sending = cmd.action === 'enviar';
    if (sending ? current.status !== 'no visto' || current.sent_at !== null : role !== 'jefe') return data;
    if (cmd.action === 'pedido' && !data.items.some(i => i.order_id === current.id)) return data;
    const updated = sending
      ? { ...current, sent_at: now }
      : { ...current, status: cmd.action, closed_at: cmd.action === 'pedido' ? now : null };
    return { ...data, orders: data.orders.map(o => o.id === current.id ? updated : o) };
  }

  if (current?.status === 'visto' && role !== 'jefe') return data;
  const product = data.products.find(p => p.id === cmd.product && p.supplier_id === cmd.supplier);
  if (!product) return data;
  const order = current ?? {
    id: 'pedido-' + data.orders.length, supplier_id: cmd.supplier,
    status: 'no visto', sent_at: null, closed_at: null,
  };
  const existing = data.items.find(i => i.order_id === order.id && i.product_id === product.id);
  const quantity = cmd.quantity + (cmd.delta ? existing?.quantity ?? 0 : 0);
  if (quantity <= 0 && !existing) return data;
  const items = data.items.filter(i => i !== existing);
  if (quantity > 0) items.push({ order_id: order.id, product_id: product.id, name: existing?.name ?? product.name, quantity });
  return { ...data, items, orders: current ? data.orders : [...data.orders, order] };
}

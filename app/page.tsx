'use client';

import { createClient } from '@supabase/supabase-js';
import { useEffect, useState, useCallback } from 'react';
import { applyDemo, exampleData, type Command, type Order, type Planilla } from './demo';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;
const demo = process.env.NODE_ENV === 'development' && !url && !key;

export default function Home() {
  const [role, R] = useState(demo ? 'empleado' : '');
  const [email, E] = useState(''), [password, P] = useState('');
  const [data, setData] = useState<Planilla>(() => demo
    ? exampleData()
    : { suppliers: [], products: [], orders: [], items: [] });
  const { suppliers: sup, products, orders, items } = data;
  const [selected, D] = useState(''), [tab, T] = useState('Planilla');
  const [search, Q] = useState(''), [name, N] = useState(''), [error, X] = useState('');
  const [from, F] = useState(''), [to, G] = useState('');

  const load = useCallback(async () => {
    if (!db) return;
    const [suppliers, products, orders, items] = await Promise.all([
      db.from('suppliers').select('*'), db.from('products').select('*'),
      db.from('orders').select('*'), db.from('items').select('*'),
    ]);
    setData({ suppliers: suppliers.data || [], products: products.data || [],
      orders: orders.data || [], items: items.data || [] });
  }, []);

  useEffect(() => {
    if (demo) return;
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
    if (!db) return;
    db.auth.getUser().then(async ({ data }) => {
      if (data.user) {
        const r = await db.from('profiles').select('role').eq('id', data.user.id).single();
        R(r.data?.role || '');
      }
    });
  }, []);

  useEffect(() => {
    if (!db || !role) return;
    load();
    const channel = db.channel('pedidos').on('postgres_changes', { event: '*', schema: 'public' }, async payload => {
      load();
      if (role === 'jefe' && payload.table === 'orders' && payload.eventType === 'UPDATE') {
        const n = payload.new as Order, old = payload.old as Partial<Order>;
        if (n.sent_at && !old.sent_at && Notification.permission === 'granted') {
          const reg = await navigator.serviceWorker.ready;
          reg.showNotification('Nuevo pedido', { body: 'Hay un pedido de proveedor para revisar' });
        }
      }
    }).subscribe();
    return () => { db.removeChannel(channel); };
  }, [role, load]);

  const run = async (cmd: Command) => {
    if (demo) {
      const now = new Date().toISOString();
      setData(prev => applyDemo(prev, role, cmd, now));
      return;
    }
    if (!db) return;
    const result = await (cmd.type === 'item'
      ? db.rpc('change_item', { s: cmd.supplier, p: cmd.product, q: cmd.quantity, delta: cmd.delta })
      : cmd.type === 'order'
        ? db.rpc('order_action', { s: cmd.supplier, a: cmd.action })
        : cmd.type === 'add'
          ? cmd.supplier === null
            ? db.from('suppliers').insert({ name: cmd.name })
            : db.from('products').insert({ name: cmd.name, supplier_id: cmd.supplier })
          : db.from(cmd.table).update(cmd.changes).eq('id', cmd.id));
    X(result.error?.message || '');
    await load();
  };

  const s = sup.find(x => x.active && x.id === selected)?.id || sup.find(x => x.active)?.id || '';
  const order = orders.find(x => x.supplier_id === s && x.status !== 'pedido');
  const lines = items.filter(x => x.order_id === order?.id);
  const boss = role === 'jefe', editable = boss || order?.status !== 'visto';
  const change = (product: string, quantity: number, delta = false) =>
    run({ type: 'item', supplier: s, product, quantity, delta });
  const action = (action: 'enviar' | 'visto' | 'no visto' | 'pedido') =>
    run({ type: 'order', supplier: s, action });

  if (!db && !demo) return <main className="p-8"><h1>Pedidos a proveedores</h1>
    <section>Configurá Supabase en .env.local para comenzar. Consultá README.md.</section>
  </main>;
  if (db && !role) return <main className="max-w-md mx-auto p-6">
    <h1>Pedidos a proveedores</h1>
    <section>
      <form onSubmit={async e => {
        e.preventDefault();
        const r = await db.auth.signInWithPassword({ email, password });
        if (r.error) { X(r.error.message); return; }
        const p = await db.from('profiles').select('role').eq('id', r.data.user.id).single();
        R(p.data?.role || '');
        X(p.error?.message || '');
      }}>
        <label>Correo</label><input type="email" value={email} onChange={e => E(e.target.value)} required />
        <label>Contraseña</label><input type="password" value={password} onChange={e => P(e.target.value)} required />
        <button className="primary block mt-4">Ingresar</button>
      </form>
      {error}
    </section>
  </main>;

  return <main className="max-w-6xl mx-auto p-4 md:p-8">
    {demo && <p className="mb-4 text-sm text-rose-200">
      Modo demo · Datos de ejemplo. No se envían pedidos reales.
    </p>}
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1>Pedidos a proveedores</h1>
      <div className="flex flex-wrap items-center gap-2">
        <span>{boss ? 'Jefe' : 'Empleado'}</span>
        {demo
          ? <button onClick={() => R(boss ? 'empleado' : 'jefe')}>Cambiar a {boss ? 'empleado' : 'jefe'}</button>
          : <button onClick={async () => { await db?.auth.signOut(); R(''); }}>Salir</button>}
      </div>
    </header>
    <nav className="flex flex-wrap gap-2 my-4">
      {['Planilla', 'Catálogo', 'Proveedores', 'Historial'].map(t =>
        <button className={tab === t ? 'primary' : ''} key={t} onClick={() => { T(t); Q(''); N(''); }}>{t}</button>)}
    </nav>
    {error && <p className="text-red-300">{error}</p>}
    {!demo && boss && <button onClick={() => Notification.requestPermission()}>Activar avisos</button>}

    {tab !== 'Historial' && tab !== 'Proveedores' && <section>
      <label htmlFor="proveedor">Proveedor</label>
      <select id="proveedor" value={s} onChange={e => D(e.target.value)}>
        {sup.filter(x => x.active).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
    </section>}

    {tab === 'Planilla' && <div className="grid md:grid-cols-2 gap-4">
      <section>
        <h2>Productos</h2>
        <input placeholder="Buscar producto" value={search} onChange={e => Q(e.target.value)} />
        {products.filter(p => p.active && p.supplier_id === s && p.name.toLowerCase().includes(search.toLowerCase()))
          .map(p => <div className="flex justify-between items-center py-3 border-b border-zinc-700" key={p.id}>
            {p.name}
            <button disabled={!editable} onClick={() => change(p.id, 1, true)}>+ Agregar</button>
          </div>)}
      </section>
      <section>
        <h2>Pedido · {order?.status || 'no visto'}</h2>
        {lines.map(i => <div key={i.product_id} className="flex flex-wrap gap-2 items-center py-3 border-b border-zinc-700">
          <span className="flex-1">{i.name}</span>
          <button disabled={!editable} onClick={() => change(i.product_id, -1, true)}>−</button>
          <span>{i.quantity}</span>
          <button disabled={!editable} onClick={() => change(i.product_id, 1, true)}>+</button>
          <button disabled={!editable} onClick={() => change(i.product_id, 0)}>Quitar</button>
        </div>)}
        <p className="my-3">{lines.reduce((a, i) => a + i.quantity, 0)} unidades</p>
        <div className="flex flex-wrap gap-2">
          <button className="primary" disabled={!lines.length || !!order?.sent_at || !editable} onClick={() => action('enviar')}>
            {order?.sent_at ? 'Enviado' : 'Enviar pedido'}
          </button>
          {boss && order && <>
            <button onClick={() => action(order.status === 'visto' ? 'no visto' : 'visto')}>
              {order.status === 'visto' ? 'Desbloquear' : 'Marcar visto'}
            </button>
            <button disabled={!lines.length} onClick={() => action('pedido')}>Marcar pedido</button>
          </>}
        </div>
      </section>
    </div>}

    {(tab === 'Catálogo' || tab === 'Proveedores') && <section>
      <h2>{tab}</h2>
      <form className="flex gap-2 my-3" onSubmit={async e => {
        e.preventDefault();
        if (!name.trim()) return;
        await run({ type: 'add', supplier: tab === 'Catálogo' ? s : null, name: name.trim() });
        N('');
      }}>
        <input required placeholder="Nombre" value={name} onChange={e => N(e.target.value)} />
        <button className="primary" disabled={tab === 'Catálogo' && !s}>Agregar</button>
      </form>
      {(tab === 'Catálogo' ? products.filter(p => p.supplier_id === s) : sup).map(p => {
        const edit = (changes: { name?: string; active?: boolean }) =>
          run({ type: 'edit', table: tab === 'Catálogo' ? 'products' : 'suppliers', id: p.id, changes });
        return <div key={p.id} className="flex flex-wrap gap-2 items-center py-2">
          <span className="flex-1">{p.name}</span>
          <button onClick={() => {
            const n = prompt('Nombre', p.name);
            if (n?.trim()) edit({ name: n.trim() });
          }}>Editar</button>
          <button onClick={() => edit({ active: !p.active })}>{p.active ? 'Desactivar' : 'Activar'}</button>
        </div>;
      })}
    </section>}

    {tab === 'Historial' && <section>
      <h2>Historial</h2>
      <div className="flex flex-wrap gap-2">
        <select value={selected} onChange={e => D(e.target.value)}>
          <option value="">Todos</option>
          {sup.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        <input type="date" value={from} onChange={e => F(e.target.value)} />
        <input type="date" value={to} onChange={e => G(e.target.value)} />
      </div>
      {orders.filter(o => o.status === 'pedido' && (!selected || o.supplier_id === selected)
        && (!from || (o.closed_at || '').slice(0, 10) >= from)
        && (!to || (o.closed_at || '').slice(0, 10) <= to))
        .map(o => <section key={o.id}>
          <h2>{sup.find(x => x.id === o.supplier_id)?.name}</h2>
          <small>{o.closed_at && new Date(o.closed_at).toLocaleString('es-AR')}</small>
          {items.filter(i => i.order_id === o.id).map(i => <p key={i.product_id}>{i.name} · {i.quantity} unidades</p>)}
        </section>)}
    </section>}
  </main>;
}

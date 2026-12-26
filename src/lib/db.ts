import { searchKey } from './text.ts';

/** The slice of expo-sqlite this file needs. The tests provide the same thing on top of node:sqlite. */
export interface Database {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: (string | number | null)[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getFirstAsync<T>(sql: string, params: (string | number | null)[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params: (string | number | null)[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export type TableStatus = 'open' | 'paid' | 'closed';

export interface TableSummary {
  id: number;
  name: string;
  nameKey: string;
  /** The current order, or null while the table is closed. */
  orderId: number | null;
  openedAt: number | null;
  paidCents: number | null;
  totalCents: number;
  itemCount: number;
}

export interface Order {
  id: number;
  tableId: number;
  tableName: string;
  openedAt: number;
  closedAt: number | null;
  /** What had been paid when the order was last marked as paid; null if it never was. */
  paidCents: number | null;
  totalCents: number;
  itemCount: number;
}

export interface OrderLine {
  id: number;
  orderId: number;
  productId: number | null;
  name: string;
  priceCents: number;
  quantity: number;
  notes: string;
}

export interface Product {
  id: number;
  name: string;
  nameKey: string;
  priceCents: number;
}

/** A rule the UI should explain, as opposed to an unexpected failure. */
export class RuleError extends Error {
  code: 'duplicate' | 'not-paid' | 'table-open';
  constructor(code: RuleError['code']) {
    super(code);
    this.code = code;
  }
}

/** Append only: each entry upgrades a phone that is one version behind. */
const migrations = [
  `
  CREATE TABLE tables (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL UNIQUE
  );
  CREATE TABLE products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL UNIQUE,
    price_cents INTEGER NOT NULL CHECK (price_cents >= 0)
  );
  CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_id INTEGER NOT NULL REFERENCES tables(id) ON DELETE CASCADE,
    opened_at INTEGER NOT NULL,
    paid_cents INTEGER,
    closed_at INTEGER
  );
  CREATE INDEX orders_by_table ON orders(table_id);
  CREATE UNIQUE INDEX one_open_order_per_table ON orders(table_id) WHERE closed_at IS NULL;
  CREATE TABLE order_lines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    notes TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX order_lines_by_order ON order_lines(order_id);
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `,
];

export async function migrate(db: Database): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  for (let version = row?.user_version ?? 0; version < migrations.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(migrations[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

export function orderStatus(order: {
  paidCents: number | null;
  totalCents: number;
  closedAt?: number | null;
}): TableStatus {
  if (order.closedAt) return 'closed';
  return order.paidCents !== null && order.paidCents >= order.totalCents ? 'paid' : 'open';
}

export function tableStatus(table: TableSummary): TableStatus {
  return table.orderId === null ? 'closed' : orderStatus(table);
}

// --- Tables ---------------------------------------------------------------

export function listTables(db: Database): Promise<TableSummary[]> {
  return db.getAllAsync<TableSummary>(
    `SELECT t.id, t.name, t.name_key AS nameKey, o.id AS orderId, o.opened_at AS openedAt, o.paid_cents AS paidCents,
            COALESCE(SUM(l.price_cents * l.quantity), 0) AS totalCents, COALESCE(SUM(l.quantity), 0) AS itemCount
     FROM tables t
     LEFT JOIN orders o ON o.table_id = t.id AND o.closed_at IS NULL
     LEFT JOIN order_lines l ON l.order_id = o.id
     GROUP BY t.id`,
    [],
  );
}

export function getTable(db: Database, id: number): Promise<{ id: number; name: string } | null> {
  return db.getFirstAsync('SELECT id, name FROM tables WHERE id = ?', [id]);
}

async function assertNameFree(db: Database, from: 'tables' | 'products', key: string, exceptId = -1) {
  const clash = await db.getFirstAsync(`SELECT id FROM ${from} WHERE name_key = ? AND id <> ?`, [key, exceptId]);
  if (clash) throw new RuleError('duplicate');
}

/** Creates a table and opens it straight away. */
export async function createTable(db: Database, name: string): Promise<number> {
  let id = 0;
  await db.withTransactionAsync(async () => {
    await assertNameFree(db, 'tables', searchKey(name));
    const result = await db.runAsync('INSERT INTO tables (name, name_key) VALUES (?, ?)', [
      name.trim(),
      searchKey(name),
    ]);
    id = result.lastInsertRowId;
    await openTable(db, id);
  });
  return id;
}

export async function renameTable(db: Database, id: number, name: string): Promise<void> {
  await assertNameFree(db, 'tables', searchKey(name), id);
  await db.runAsync('UPDATE tables SET name = ?, name_key = ? WHERE id = ?', [name.trim(), searchKey(name), id]);
}

export async function deleteTable(db: Database, id: number): Promise<void> {
  if (await getOpenOrder(db, id)) throw new RuleError('table-open');
  await db.runAsync('DELETE FROM tables WHERE id = ?', [id]);
}

/** Starts a new, empty order. Does nothing if the table is already open. */
export async function openTable(db: Database, tableId: number): Promise<void> {
  await db.runAsync('INSERT OR IGNORE INTO orders (table_id, opened_at) VALUES (?, ?)', [tableId, Date.now()]);
}

// --- Orders ---------------------------------------------------------------

const selectOrder = `
  SELECT o.id, o.table_id AS tableId, t.name AS tableName, o.opened_at AS openedAt, o.closed_at AS closedAt,
         o.paid_cents AS paidCents, COALESCE(SUM(l.price_cents * l.quantity), 0) AS totalCents,
         COALESCE(SUM(l.quantity), 0) AS itemCount
  FROM orders o JOIN tables t ON t.id = o.table_id LEFT JOIN order_lines l ON l.order_id = o.id`;

export function getOrder(db: Database, id: number): Promise<Order | null> {
  return db.getFirstAsync<Order>(`${selectOrder} WHERE o.id = ? GROUP BY o.id`, [id]);
}

export function getOpenOrder(db: Database, tableId: number): Promise<Order | null> {
  return db.getFirstAsync<Order>(`${selectOrder} WHERE o.table_id = ? AND o.closed_at IS NULL GROUP BY o.id`, [
    tableId,
  ]);
}

export function listPastOrders(db: Database, tableId: number): Promise<Order[]> {
  return db.getAllAsync<Order>(
    `${selectOrder} WHERE o.table_id = ? AND o.closed_at IS NOT NULL
     GROUP BY o.id ORDER BY o.closed_at DESC, o.id DESC LIMIT 50`,
    [tableId],
  );
}

export async function markPaid(db: Database, orderId: number): Promise<void> {
  await db.runAsync(
    `UPDATE orders SET paid_cents =
       (SELECT COALESCE(SUM(price_cents * quantity), 0) FROM order_lines WHERE order_id = orders.id)
     WHERE id = ? AND closed_at IS NULL`,
    [orderId],
  );
}

export async function undoPaid(db: Database, orderId: number): Promise<void> {
  await db.runAsync('UPDATE orders SET paid_cents = NULL WHERE id = ? AND closed_at IS NULL', [orderId]);
}

/** Only paid orders can be closed. An order with nothing on it is simply discarded. */
export async function closeOrder(db: Database, orderId: number): Promise<void> {
  const order = await getOrder(db, orderId);
  if (!order || order.closedAt) return;
  if (order.itemCount === 0) {
    await db.runAsync('DELETE FROM orders WHERE id = ?', [orderId]);
    return;
  }
  if (orderStatus(order) !== 'paid') throw new RuleError('not-paid');
  await db.runAsync('UPDATE orders SET closed_at = ? WHERE id = ?', [Date.now(), orderId]);
}

/** Brings back an order that was closed by mistake. */
export async function reopenOrder(db: Database, orderId: number): Promise<void> {
  const order = await getOrder(db, orderId);
  if (!order || !order.closedAt) return;
  if (await getOpenOrder(db, order.tableId)) throw new RuleError('table-open');
  await db.runAsync('UPDATE orders SET closed_at = NULL WHERE id = ?', [orderId]);
}

// --- Order lines ----------------------------------------------------------

const selectLine = `
  SELECT id, order_id AS orderId, product_id AS productId, name, price_cents AS priceCents, quantity, notes
  FROM order_lines`;

export function listLines(db: Database, orderId: number): Promise<OrderLine[]> {
  return db.getAllAsync<OrderLine>(`${selectLine} WHERE order_id = ? ORDER BY id`, [orderId]);
}

export function getLine(db: Database, id: number): Promise<OrderLine | null> {
  return db.getFirstAsync<OrderLine>(`${selectLine} WHERE id = ?`, [id]);
}

/**
 * Adds a product to an order and remembers its name and price in the catalogue.
 * The same product, price and notes goes onto the existing line.
 */
export async function addLine(
  db: Database,
  orderId: number,
  item: { name: string; priceCents: number; quantity: number; notes: string },
): Promise<void> {
  await db.withTransactionAsync(async () => {
    const product = await saveToCatalogue(db, item.name, item.priceCents);
    const notes = item.notes.trim();
    const merged = await db.runAsync(
      `UPDATE order_lines SET quantity = quantity + ?
       WHERE id = (SELECT MIN(id) FROM order_lines
                   WHERE order_id = ? AND product_id = ? AND name = ? AND price_cents = ? AND notes = ?)`,
      [item.quantity, orderId, product.id, product.name, item.priceCents, notes],
    );
    if (merged.changes > 0) return;
    await db.runAsync(
      'INSERT INTO order_lines (order_id, product_id, name, price_cents, quantity, notes) VALUES (?, ?, ?, ?, ?, ?)',
      [orderId, product.id, product.name, item.priceCents, item.quantity, notes],
    );
  });
}

/** A corrected price also goes to the catalogue; other lines keep the price they were ordered at. */
export async function updateLine(
  db: Database,
  id: number,
  changes: { priceCents: number; quantity: number; notes: string },
): Promise<void> {
  await db.withTransactionAsync(async () => {
    const line = await getLine(db, id);
    if (!line) return;
    if (changes.priceCents !== line.priceCents && line.productId !== null) {
      await db.runAsync('UPDATE products SET price_cents = ? WHERE id = ?', [changes.priceCents, line.productId]);
    }
    await db.runAsync('UPDATE order_lines SET price_cents = ?, quantity = ?, notes = ? WHERE id = ?', [
      changes.priceCents,
      changes.quantity,
      changes.notes.trim(),
      id,
    ]);
  });
}

/** Relative on purpose, so that fast repeated taps all count. Never goes below one. */
export async function changeQuantity(db: Database, lineId: number, by: number): Promise<void> {
  await db.runAsync('UPDATE order_lines SET quantity = MAX(1, quantity + ?) WHERE id = ?', [by, lineId]);
}

export async function removeLine(db: Database, id: number): Promise<void> {
  await db.runAsync('DELETE FROM order_lines WHERE id = ?', [id]);
}

// --- Catalogue ------------------------------------------------------------

const selectProduct = 'SELECT id, name, name_key AS nameKey, price_cents AS priceCents FROM products';

export function listProducts(db: Database): Promise<Product[]> {
  return db.getAllAsync<Product>(selectProduct, []);
}

export function getProduct(db: Database, id: number): Promise<Product | null> {
  return db.getFirstAsync<Product>(`${selectProduct} WHERE id = ?`, [id]);
}

async function saveToCatalogue(db: Database, name: string, priceCents: number): Promise<Product> {
  await db.runAsync(
    `INSERT INTO products (name, name_key, price_cents) VALUES (?, ?, ?)
     ON CONFLICT(name_key) DO UPDATE SET price_cents = excluded.price_cents`,
    [name.trim(), searchKey(name), priceCents],
  );
  return (await db.getFirstAsync<Product>(`${selectProduct} WHERE name_key = ?`, [searchKey(name)]))!;
}

export async function createProduct(db: Database, name: string, priceCents: number): Promise<void> {
  await assertNameFree(db, 'products', searchKey(name));
  await saveToCatalogue(db, name, priceCents);
}

export async function updateProduct(db: Database, id: number, name: string, priceCents: number): Promise<void> {
  await assertNameFree(db, 'products', searchKey(name), id);
  await db.runAsync('UPDATE products SET name = ?, name_key = ?, price_cents = ? WHERE id = ?', [
    name.trim(),
    searchKey(name),
    priceCents,
    id,
  ]);
}

export async function deleteProduct(db: Database, id: number): Promise<void> {
  await db.runAsync('DELETE FROM products WHERE id = ?', [id]);
}

// --- Settings -------------------------------------------------------------

export async function getSetting(db: Database, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setSetting(db: Database, key: string, value: string): Promise<void> {
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
}

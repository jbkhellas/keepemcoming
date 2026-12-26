import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, test } from 'node:test';

import * as store from '../src/lib/db.ts';
import { formatMoney, parsePrice, priceToInput } from '../src/lib/money.ts';
import { strings } from '../src/lib/strings.ts';
import { compareNames, matches, searchKey } from '../src/lib/text.ts';

function openDatabase(): store.Database {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql) => db.exec(sql),
    runAsync: async (sql, params) => {
      const result = db.prepare(sql).run(...params);
      return { lastInsertRowId: Number(result.lastInsertRowid), changes: Number(result.changes) };
    },
    getFirstAsync: async <T>(sql: string, params: (string | number | null)[]) =>
      (db.prepare(sql).get(...params) as T | undefined) ?? null,
    getAllAsync: async <T>(sql: string, params: (string | number | null)[]) => db.prepare(sql).all(...params) as T[],
    withTransactionAsync: async (task) => {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

let db: store.Database;
beforeEach(async () => {
  db = openDatabase();
  await store.migrate(db);
});

const coffee = { name: 'Καφές', priceCents: 250, quantity: 1, notes: '' };
const rule = (code: string) => (error: unknown) => error instanceof store.RuleError && error.code === code;

async function newOrder(name = 'T1') {
  const tableId = await store.createTable(db, name);
  const order = await store.getOpenOrder(db, tableId);
  return { tableId, orderId: order!.id };
}

test('migrating twice is harmless', async () => {
  await newOrder();
  await store.migrate(db);
  assert.equal((await store.listTables(db)).length, 1);
});

test('a table goes open, paid, closed and open again with a fresh order', async () => {
  const { tableId, orderId } = await newOrder();
  const status = async () => store.tableStatus((await store.listTables(db))[0]);

  await store.addLine(db, orderId, { ...coffee, quantity: 2 });
  assert.equal(await status(), 'open');
  await assert.rejects(store.closeOrder(db, orderId), rule('not-paid'));

  await store.markPaid(db, orderId);
  assert.equal(await status(), 'paid');
  await store.closeOrder(db, orderId);
  assert.equal(await status(), 'closed');

  await store.openTable(db, tableId);
  await store.openTable(db, tableId);
  const second = await store.getOpenOrder(db, tableId);
  assert.notEqual(second!.id, orderId);
  assert.equal(second!.totalCents, 0);

  const past = await store.listPastOrders(db, tableId);
  assert.deepEqual(past.map((o) => [o.id, o.totalCents]), [[orderId, 500]]);
  await assert.rejects(store.reopenOrder(db, orderId), rule('table-open'));

  await store.closeOrder(db, second!.id);
  assert.equal((await store.listPastOrders(db, tableId)).length, 1, 'empty orders are not kept');
  await store.reopenOrder(db, orderId);
  assert.equal(await status(), 'paid');
});

test('ordering more after paying leaves only the difference to pay', async () => {
  const { orderId } = await newOrder();
  await store.addLine(db, orderId, coffee);
  await store.markPaid(db, orderId);
  await store.addLine(db, orderId, coffee);
  const order = (await store.getOrder(db, orderId))!;
  assert.equal(store.orderStatus(order), 'open');
  assert.equal(order.totalCents - order.paidCents!, 250);
  await store.undoPaid(db, orderId);
  assert.equal((await store.getOrder(db, orderId))!.paidCents, null);
});

test('entered products land in the catalogue once, without notes, at the latest price', async () => {
  const { orderId } = await newOrder();
  await store.addLine(db, orderId, { ...coffee, notes: 'χωρίς ζάχαρη' });
  await store.addLine(db, orderId, { ...coffee, name: 'ΚΑΦΕΣ ', priceCents: 300 });
  const products = await store.listProducts(db);
  assert.equal(products.length, 1);
  assert.equal(products[0].name, 'Καφές');
  assert.equal(products[0].priceCents, 300);
  assert.ok(!('notes' in products[0]));
  const lines = await store.listLines(db, orderId);
  assert.deepEqual(lines.map((l) => [l.priceCents, l.notes]), [[250, 'χωρίς ζάχαρη'], [300, '']]);
});

test('identical lines merge, different notes do not', async () => {
  const { orderId } = await newOrder();
  await store.addLine(db, orderId, coffee);
  await store.addLine(db, orderId, { ...coffee, quantity: 2 });
  await store.addLine(db, orderId, { ...coffee, notes: 'γλυκός' });
  assert.deepEqual((await store.listLines(db, orderId)).map((l) => l.quantity), [3, 1]);
});

test('quantity never drops below one, and lines can be edited and removed', async () => {
  const { orderId } = await newOrder();
  await store.addLine(db, orderId, coffee);
  const [line] = await store.listLines(db, orderId);
  await store.changeQuantity(db, line.id, 1);
  await store.changeQuantity(db, line.id, -5);
  assert.equal((await store.getLine(db, line.id))!.quantity, 1);
  await store.updateLine(db, line.id, { priceCents: 280, quantity: 4, notes: ' σκέτος ' });
  assert.equal((await store.getOrder(db, orderId))!.totalCents, 1120);
  assert.equal((await store.getLine(db, line.id))!.notes, 'σκέτος');
  assert.equal((await store.listProducts(db))[0].priceCents, 280);
  await store.removeLine(db, line.id);
  assert.equal((await store.getOrder(db, orderId))!.itemCount, 0);
});

test('deleting a product keeps existing orders intact', async () => {
  const { orderId } = await newOrder();
  await store.addLine(db, orderId, coffee);
  await store.deleteProduct(db, (await store.listProducts(db))[0].id);
  const [line] = await store.listLines(db, orderId);
  assert.equal(line.productId, null);
  assert.equal(line.name, 'Καφές');
});

test('names are unique, ignoring case and accents', async () => {
  const { tableId, orderId } = await newOrder('Βεράντα 1');
  await assert.rejects(store.createTable(db, 'βεραντα  1'), rule('duplicate'));
  await store.renameTable(db, tableId, 'ΒΕΡΑΝΤΑ 1');
  await store.createProduct(db, 'Tea', 200);
  await assert.rejects(store.createProduct(db, 'tea', 100), rule('duplicate'));
  await store.addLine(db, orderId, coffee);
  await assert.rejects(store.deleteTable(db, tableId), rule('table-open'));
  await store.markPaid(db, orderId);
  await store.closeOrder(db, orderId);
  await store.deleteTable(db, tableId);
  assert.equal(await store.getOrder(db, orderId), null);
});

test('settings', async () => {
  assert.equal(await store.getSetting(db, 'language'), null);
  await store.setSetting(db, 'language', 'el');
  await store.setSetting(db, 'language', 'en');
  assert.equal(await store.getSetting(db, 'language'), 'en');
});

test('search and sorting', () => {
  assert.equal(searchKey(' ΚΑΦΈΣ  Ελληνικός'), 'καφεσ ελληνικοσ');
  assert.ok(matches(searchKey('Φρέντο Εσπρέσο'), 'εσπρ φρεν'));
  assert.ok(matches(searchKey('Tea'), ''));
  assert.ok(!matches(searchKey('Tea'), 'coffee'));
  assert.deepEqual(['T10', 't2', 'A'].sort(compareNames), ['A', 't2', 'T10']);
});

test('prices', () => {
  assert.equal(parsePrice('3'), 300);
  assert.equal(parsePrice('3,5'), 350);
  assert.equal(parsePrice('19.99'), 1999);
  assert.equal(parsePrice(',50'), 50);
  for (const bad of ['', '.', 'abc', '1,2,3', '-1', '1.234']) assert.equal(parsePrice(bad), null, bad);
  assert.equal(formatMoney(123456, 'en'), '€1,234.56');
  assert.equal(formatMoney(123456, 'el'), '1.234,56\u00a0€');
  assert.equal(formatMoney(5, 'en'), '€0.05');
  assert.equal(parsePrice(priceToInput(1205, 'el')), 1205);
});

test('both languages use the same placeholders', () => {
  const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(strings.en) as (keyof typeof strings.en)[]) {
    assert.deepEqual(placeholders(strings.el[key]), placeholders(strings.en[key]), key);
  }
});

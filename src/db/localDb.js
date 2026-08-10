import * as SQLite from 'expo-sqlite';
import { v4 as uuidv4 } from 'uuid';

let db = null;

export function getDb() {
  if (!db) db = SQLite.openDatabaseSync('alfarooq_mobile.db');
  return db;
}

export function initMobileDb() {
  const db = getDb();
  db.execSync(`PRAGMA journal_mode = WAL;`);

  db.execSync(`
    CREATE TABLE IF NOT EXISTS frames (
      id TEXT PRIMARY KEY, barcode TEXT, brand TEXT NOT NULL,
      model_number TEXT NOT NULL, color TEXT, size TEXT,
      selling_price REAL DEFAULT 0, stock_quantity INTEGER DEFAULT 0,
      stock_status TEXT DEFAULT 'In Stock', is_active INTEGER DEFAULT 1,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS lenses (
      id TEXT PRIMARY KEY, barcode TEXT, lens_type TEXT NOT NULL,
      material TEXT NOT NULL, coating TEXT, brand TEXT, sph TEXT, cyl TEXT, axis TEXT,
      is_custom INTEGER DEFAULT 0, selling_price REAL DEFAULT 0,
      stock_quantity INTEGER DEFAULT 0, stock_status TEXT DEFAULT 'In Stock',
      is_active INTEGER DEFAULT 1, updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS contact_lenses (
      id TEXT PRIMARY KEY, barcode TEXT, brand TEXT NOT NULL,
      type TEXT NOT NULL, power TEXT, bc TEXT, dia TEXT,
      selling_price REAL DEFAULT 0, stock_quantity INTEGER DEFAULT 0,
      stock_status TEXT DEFAULT 'In Stock', is_active INTEGER DEFAULT 1,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS offline_sales (
      id TEXT PRIMARY KEY,
      order_number TEXT UNIQUE NOT NULL,
      cashier_id TEXT NOT NULL,
      cashier_name TEXT,
      subtotal REAL DEFAULT 0,
      discount REAL DEFAULT 0,
      total_amount REAL DEFAULT 0,
      amount_paid REAL DEFAULT 0,
      balance_due REAL DEFAULT 0,
      payment_method TEXT DEFAULT 'Cash',
      status TEXT DEFAULT 'Completed',
      customer_name TEXT,
      customer_phone TEXT,
      synced INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS offline_sale_items (
      id TEXT PRIMARY KEY,
      sale_id TEXT NOT NULL,
      item_type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      item_label TEXT NOT NULL,
      quantity INTEGER DEFAULT 1,
      unit_price REAL DEFAULT 0,
      line_total REAL DEFAULT 0,
      cost_price_snapshot REAL DEFAULT 0,
      is_custom_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS offline_prescriptions (
      id TEXT PRIMARY KEY, sale_id TEXT NOT NULL,
      re_sph TEXT, re_cyl TEXT, re_axis TEXT, re_add TEXT,
      le_sph TEXT, le_cyl TEXT, le_axis TEXT, le_add TEXT,
      pd TEXT, doctor_name TEXT, notes TEXT
    );

    CREATE TABLE IF NOT EXISTS app_config (
      key TEXT PRIMARY KEY, value TEXT
    );
  `);
}

// ── Sync inventory from server ────────────────────────────────────
export function syncInventoryToLocal(inventory) {
  const db = getDb();

  const insertFrame = db.prepareSync(`INSERT OR REPLACE INTO frames
    (id, barcode, brand, model_number, color, size, selling_price, stock_quantity, stock_status, is_active, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  const insertLens = db.prepareSync(`INSERT OR REPLACE INTO lenses
    (id, barcode, lens_type, material, coating, brand, sph, cyl, axis, is_custom, selling_price, stock_quantity, stock_status, is_active, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  const insertCL = db.prepareSync(`INSERT OR REPLACE INTO contact_lenses
    (id, barcode, brand, type, power, bc, dia, selling_price, stock_quantity, stock_status, is_active, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  db.execSync('BEGIN');
  try {
    for (const f of inventory.frames || []) {
      insertFrame.executeSync([f.id, f.barcode, f.brand, f.model_number, f.color, f.size,
        f.selling_price, f.stock_quantity, f.stock_quantity > 0 ? 'In Stock' : 'Out of Stock', f.is_active, f.updated_at]);
    }
    for (const l of inventory.lenses || []) {
      insertLens.executeSync([l.id, l.barcode, l.lens_type, l.material, l.coating, l.brand,
        l.sph, l.cyl, l.axis, l.is_custom, l.selling_price, l.stock_quantity,
        l.is_custom ? 'Made to Order' : l.stock_quantity > 0 ? 'In Stock' : 'Out of Stock', l.is_active, l.updated_at]);
    }
    for (const c of inventory.contactLenses || []) {
      insertCL.executeSync([c.id, c.barcode, c.brand, c.type, c.power, c.bc, c.dia,
        c.selling_price, c.stock_quantity, c.stock_quantity > 0 ? 'In Stock' : 'Out of Stock', c.is_active, c.updated_at]);
    }
    db.execSync('COMMIT');
  } catch (e) {
    db.execSync('ROLLBACK');
    throw e;
  }
}

// ── Local search ──────────────────────────────────────────────────
export function localSearchInventory(query) {
  const db = getDb();
  const s = `%${query}%`;
  const frames = db.getAllSync(
    `SELECT *, 'frame' as item_type FROM frames WHERE is_active=1 AND (brand LIKE ? OR model_number LIKE ? OR barcode LIKE ?) LIMIT 20`, [s, s, s]);
  const lenses = db.getAllSync(
    `SELECT *, 'lens' as item_type FROM lenses WHERE is_active=1 AND (brand LIKE ? OR lens_type LIKE ? OR barcode LIKE ?) LIMIT 20`, [s, s, s]);
  const contactLenses = db.getAllSync(
    `SELECT *, 'contact_lens' as item_type FROM contact_lenses WHERE is_active=1 AND (brand LIKE ? OR type LIKE ? OR barcode LIKE ?) LIMIT 20`, [s, s, s]);
  return { frames, lenses, contactLenses };
}

// ── Save offline sale ─────────────────────────────────────────────
export function saveOfflineSale(saleData, items, prescription) {
  const db = getDb();
  const saleId = uuidv4();

  // Get next order number
  const count = db.getFirstSync('SELECT COUNT(*) as c FROM offline_sales').c;
  const orderNumber = `AFO-OFF-${(count + 1).toString().padStart(4, '0')}`;

  const subtotal = items.reduce((a, i) => a + i.unit_price * i.quantity, 0);
  const discount = saleData.discount || 0;
  const total = subtotal - discount;
  const amountPaid = saleData.amount_paid ?? total;

  db.execSync('BEGIN');
  try {
    db.runSync(
      `INSERT INTO offline_sales (id, order_number, cashier_id, cashier_name, subtotal, discount,
        total_amount, amount_paid, balance_due, payment_method, status, customer_name, customer_phone, synced)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [saleId, orderNumber, saleData.cashier_id, saleData.cashier_name, subtotal, discount,
        total, amountPaid, total - amountPaid, saleData.payment_method || 'Cash',
        'Completed', saleData.customer?.name || null, saleData.customer?.phone || null]
    );

    for (const item of items) {
      db.runSync(
        `INSERT INTO offline_sale_items (id, sale_id, item_type, item_id, item_label, quantity, unit_price, line_total, cost_price_snapshot, is_custom_order)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [uuidv4(), saleId, item.item_type, item.item_id, item.label,
          item.quantity, item.unit_price, item.unit_price * item.quantity, 0, item.is_custom_order ? 1 : 0]
      );
      // Deduct from local stock if not custom
      if (!item.is_custom_order) {
        const table = item.item_type === 'frame' ? 'frames' : item.item_type === 'lens' ? 'lenses' : 'contact_lenses';
        db.runSync(`UPDATE ${table} SET stock_quantity = stock_quantity - ? WHERE id = ?`, [item.quantity, item.item_id]);
      }
    }

    if (prescription) {
      const hasRx = ['re_sph','re_cyl','re_axis','re_add','le_sph','le_cyl','le_axis','le_add'].some(k => prescription[k]);
      if (hasRx) {
        db.runSync(
          `INSERT INTO offline_prescriptions (id, sale_id, re_sph, re_cyl, re_axis, re_add, le_sph, le_cyl, le_axis, le_add, pd, doctor_name, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [uuidv4(), saleId, prescription.re_sph, prescription.re_cyl, prescription.re_axis, prescription.re_add,
            prescription.le_sph, prescription.le_cyl, prescription.le_axis, prescription.le_add,
            prescription.pd, prescription.doctor_name, prescription.notes]
        );
      }
    }

    db.execSync('COMMIT');
    return { success: true, saleId, orderNumber, total };
  } catch (e) {
    db.execSync('ROLLBACK');
    return { success: false, message: e.message };
  }
}

// ── Get unsynced sales ────────────────────────────────────────────
export function getUnsyncedSales() {
  const db = getDb();
  const sales = db.getAllSync('SELECT * FROM offline_sales WHERE synced = 0');
  return sales.map(sale => ({
    ...sale,
    items: db.getAllSync('SELECT * FROM offline_sale_items WHERE sale_id = ?', [sale.id]),
    prescription: db.getFirstSync('SELECT * FROM offline_prescriptions WHERE sale_id = ?', [sale.id]) || null
  }));
}

export function markSalesSynced(saleIds) {
  const db = getDb();
  for (const id of saleIds) {
    db.runSync('UPDATE offline_sales SET synced = 1 WHERE id = ?', [id]);
  }
}

export function getOfflineSales() {
  const db = getDb();
  return db.getAllSync('SELECT * FROM offline_sales ORDER BY created_at DESC LIMIT 50');
}

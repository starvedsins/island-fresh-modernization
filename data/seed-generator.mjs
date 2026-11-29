// Island Fresh Grocery & Variety Store — Deterministic Synthetic Jamaica Dataset Generator
// NOTE: All products, suppliers, staff, customers, prices, and 28-day transactions are
// explicitly SYNTHETIC DEMO DATA created for the CIT3021 / AI in Business Symposium prototype.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Simple deterministic PRNG (Mulberry32) so seeded data is 100% reproducible
function mulberry32(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSeedDatabase() {
  const rand = mulberry32(30212026);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min;

  // Reference "Today" for the store's active trading session (Saturday, Nov 28, 2026 — open day)
  const DEMO_TODAY = '2026-11-28';

  const storeProfile = {
    name: 'Island Fresh Grocery & Variety Store',
    legalNote: 'Hypothetical Jamaican neighbourhood grocery — Project Assumption & Synthetic Demo Dataset',
    address: '42 Burke Road, Spanish Town, St. Catherine, Jamaica',
    footprint: '1,800 sq. ft. retail & storeroom',
    employeesCount: 10,
    hours: 'Monday – Saturday, 7:00 a.m. – 8:00 p.m. (Closed Sundays)',
    openHour: '07:00',
    closeHour: '20:00',
    phone: '+1 (876) 555-0142',
    whatsappDisplay: '+1 (876) 555-0142 (Simulated Sandbox)',
    email: 'orders.demo@islandfresh-stcath.example',
    currency: 'JMD',
    currencySymbol: 'J$',
    demoToday: DEMO_TODAY,
    gctNote: 'Standard retail shelf prices include applicable GCT; zero-rated basic food staples marked ZR.'
  };

  const roles = [
    {
      id: 'manager',
      userId: 'USR-01',
      name: 'Marcia Campbell',
      title: 'Owner / Store Manager',
      pin: '1001',
      permissions: ['pos', 'inventory', 'costs_margins', 'receiving', 'cycle_count', 'expiry', 'suppliers', 'po_approve', 'analytics', 'forecasting', 'whatsapp', 'settings']
    },
    {
      id: 'cashier',
      userId: 'USR-02',
      name: 'Keisha Brown',
      title: 'Senior Cashier',
      pin: '2002',
      permissions: ['pos', 'inventory_basic', 'whatsapp']
    },
    {
      id: 'clerk',
      userId: 'USR-03',
      name: 'Andre Daley',
      title: 'Stock & Receiving Clerk',
      pin: '3003',
      permissions: ['inventory_basic', 'receiving', 'cycle_count', 'expiry']
    }
  ];

  const suppliers = [
    { id: 'SUP-01', name: 'GraceKennedy Foods Distribution (Demo)', contact: 'Devon Richards · +1 (876) 555-0181', location: 'Spanish Town Rd, Kingston', terms: 'Net 14 Days', leadDays: 2, balanceJmd: 68400, categories: ['Canned & Packaged Goods', 'Cooking Oil & Condiments', 'Beverages & Juices'] },
    { id: 'SUP-02', name: 'Lasco Distributors Wholesale (Demo)', contact: 'Simone Walters · +1 (876) 555-0182', location: 'White Marl, St. Catherine', terms: 'Net 14 Days', leadDays: 1, balanceJmd: 42500, categories: ['Dairy & Eggs', 'Canned & Packaged Goods', 'Toiletries & Personal Care'] },
    { id: 'SUP-03', name: 'Seprod Distribution Route (Demo)', contact: 'Garfield Shaw · +1 (876) 555-0183', location: 'Felix Fox Blvd, Kingston', terms: 'Net 7 Days', leadDays: 2, balanceJmd: 51200, categories: ['Dairy & Eggs', 'Cooking Oil & Condiments', 'Snacks & Biscuits'] },
    { id: 'SUP-04', name: 'National Bakery St. Catherine Van (Demo)', contact: 'wayne Thompson · +1 (876) 555-0184', location: 'Spanish Town Depot, St. Catherine', terms: 'Daily COD', leadDays: 1, balanceJmd: 0, categories: ['Dairy & Eggs', 'Snacks & Biscuits'] },
    { id: 'SUP-05', name: 'Wisynco Group Lakes Pen (Demo)', contact: 'Tanya Bennett · +1 (876) 555-0185', location: 'Lakes Pen, St. Catherine', terms: 'Net 14 Days', leadDays: 1, balanceJmd: 39800, categories: ['Beverages & Juices', 'Snacks & Biscuits'] },
    { id: 'SUP-06', name: 'Best Dressed / Broilers McCook Pen (Demo)', contact: 'oshane Clarke · +1 (876) 555-0186', location: 'McCook’s Pen, St. Catherine', terms: 'Net 7 Days', leadDays: 1, balanceJmd: 47600, categories: ['Frozen & Chilled Meats', 'Dairy & Eggs'] },
    { id: 'SUP-07', name: 'Derrimon Bulk Staples Trading (Demo)', contact: 'Alton Morris · +1 (876) 555-0187', location: 'Marcus Garvey Dr, Kingston', terms: 'Net 14 Days', leadDays: 2, balanceJmd: 84000, categories: ['Rice, Flour & Staples'] },
    { id: 'SUP-08', name: 'St. Catherine Small Farmers Co-op (Demo)', contact: 'Miss Beverly Linton · +1 (876) 555-0188', location: 'Bushy Park & Old Harbour, St. Catherine', terms: 'Cash on Delivery', leadDays: 1, balanceJmd: 0, categories: ['Fresh Produce'] },
    { id: 'SUP-09', name: 'Trade Winds Citrus Bog Walk (Demo)', contact: 'Kemar Henry · +1 (876) 555-0189', location: 'Bog Walk, St. Catherine', terms: 'Net 10 Days', leadDays: 1, balanceJmd: 19400, categories: ['Beverages & Juices'] },
    { id: 'SUP-10', name: 'Rainforest Seafoods Wholesale (Demo)', contact: 'Natalie Grant · +1 (876) 555-0190', location: 'Slipe Rd, Kingston', terms: 'Net 7 Days', leadDays: 2, balanceJmd: 33500, categories: ['Frozen & Chilled Meats'] },
    { id: 'SUP-11', name: 'Kirk Household & Care Distributors (Demo)', contact: 'Damion Spence · +1 (876) 555-0191', location: 'Marcus Garvey Dr, Kingston', terms: 'Net 21 Days', leadDays: 3, balanceJmd: 28900, categories: ['Toiletries & Personal Care', 'Cleaning & Household'] },
    { id: 'SUP-12', name: 'Spanish Town Snack & Bulla Van (Demo)', contact: 'Ricardo Palmer · +1 (876) 555-0192', location: 'Spanish Town, St. Catherine', terms: 'Cash on Delivery', leadDays: 1, balanceJmd: 0, categories: ['Snacks & Biscuits'] }
  ];
  // Fix capitalization in contact names
  suppliers[3].contact = 'Wayne Thompson · +1 (876) 555-0184';
  suppliers[5].contact = 'Oshane Clarke · +1 (876) 555-0186';

  // 42 products across 10 Jamaican grocery categories
  // targetEndStock controls what qtyOnHand will land at after 28 days of sales & deliveries!
  const productSpecs = [
    // 1. Rice, Flour & Staples
    { id: 'PRD-001', sku: 'STA-FLR-01', barcode: '742100010011', name: 'Counter Baking Flour (Bulk)', category: 'Rice, Flour & Staples', unit: 'lb', price: 110, cost: 78, minStock: 30, targetStock: 140, desiredEnd: 18, supplierId: 'SUP-07', isPerishable: false, expiryDate: null, batchNo: 'LOT-2611A', active: true, velocity: 'high', shelf: 'Aisle 1 · Bin A' },
    { id: 'PRD-002', sku: 'STA-RIC-02', barcode: '742100010028', name: 'Parboiled White Rice (Bulk)', category: 'Rice, Flour & Staples', unit: 'lb', price: 145, cost: 104, minStock: 40, targetStock: 160, desiredEnd: 42, supplierId: 'SUP-07', isPerishable: false, expiryDate: null, batchNo: 'LOT-2611B', active: true, velocity: 'high', shelf: 'Aisle 1 · Bin B' },
    { id: 'PRD-003', sku: 'STA-SUG-03', barcode: '742100010035', name: 'Jamaica Gold Brown Sugar (2 lb)', category: 'Rice, Flour & Staples', unit: 'bag', price: 360, cost: 275, minStock: 18, targetStock: 72, desiredEnd: 11, supplierId: 'SUP-07', isPerishable: false, expiryDate: null, batchNo: 'LOT-2610S', active: true, velocity: 'high', shelf: 'Aisle 1 · Bay 2' },
    { id: 'PRD-004', sku: 'STA-CML-04', barcode: '742100010042', name: 'Refined Yellow Cornmeal (2 lb)', category: 'Rice, Flour & Staples', unit: 'bag', price: 290, cost: 210, minStock: 15, targetStock: 60, desiredEnd: 29, supplierId: 'SUP-07', isPerishable: false, expiryDate: null, batchNo: 'LOT-2610C', active: true, velocity: 'med', shelf: 'Aisle 1 · Bay 2' },
    { id: 'PRD-005', sku: 'STA-OAT-05', barcode: '742100010059', name: 'Lasco Instant Oats Porridge Mix (400g)', category: 'Rice, Flour & Staples', unit: 'pack', price: 340, cost: 255, minStock: 12, targetStock: 48, desiredEnd: 26, supplierId: 'SUP-02', isPerishable: false, expiryDate: '2027-06-15', batchNo: 'LSC-0926', active: true, velocity: 'med', shelf: 'Aisle 1 · Bay 3' },
    { id: 'PRD-006', sku: 'STA-PEA-06', barcode: '742100010066', name: 'Dried Red Kidney Peas (1 lb)', category: 'Rice, Flour & Staples', unit: 'pack', price: 420, cost: 315, minStock: 14, targetStock: 50, desiredEnd: 22, supplierId: 'SUP-07', isPerishable: false, expiryDate: null, batchNo: 'LOT-2611P', active: true, velocity: 'med', shelf: 'Aisle 1 · Bay 4' },

    // 2. Cooking Oil & Condiments
    { id: 'PRD-007', sku: 'OIL-EVE-01', barcode: '742100020010', name: 'Eve Vegetable Cooking Oil (500ml)', category: 'Cooking Oil & Condiments', unit: 'bottle', price: 480, cost: 365, minStock: 16, targetStock: 64, desiredEnd: 14, supplierId: 'SUP-03', isPerishable: false, expiryDate: '2027-08-01', batchNo: 'SEP-2610', active: true, velocity: 'high', shelf: 'Aisle 2 · Bay 1' },
    { id: 'PRD-008', sku: 'OIL-GRK-02', barcode: '742100020027', name: 'Grace Tomato Ketchup (385g)', category: 'Cooking Oil & Condiments', unit: 'bottle', price: 350, cost: 260, minStock: 12, targetStock: 48, desiredEnd: 24, supplierId: 'SUP-01', isPerishable: false, expiryDate: '2027-05-20', batchNo: 'GK-4410', active: true, velocity: 'med', shelf: 'Aisle 2 · Bay 2' },
    { id: 'PRD-009', sku: 'OIL-JRK-03', barcode: '742100020034', name: 'Walkerswood Hot Jerk Seasoning (280g)', category: 'Cooking Oil & Condiments', unit: 'jar', price: 780, cost: 590, minStock: 8, targetStock: 24, desiredEnd: 17, supplierId: 'SUP-01', isPerishable: false, expiryDate: '2027-09-12', batchNo: 'GK-8821', active: true, velocity: 'low', shelf: 'Aisle 2 · Bay 3' },
    { id: 'PRD-010', sku: 'OIL-OLV-04', barcode: '742100020041', name: 'Imported Extra Virgin Olive Oil (500ml)', category: 'Cooking Oil & Condiments', unit: 'bottle', price: 1850, cost: 1440, minStock: 4, targetStock: 10, desiredEnd: 16, supplierId: 'SUP-01', isPerishable: false, expiryDate: '2027-04-10', batchNo: 'IMP-1102', active: true, velocity: 'slow', shelf: 'Aisle 2 · Top Shelf' },

    // 3. Canned & Packaged Goods
    { id: 'PRD-011', sku: 'CAN-ACK-01', barcode: '742100030019', name: 'Grace Ackee in Brine (540g)', category: 'Canned & Packaged Goods', unit: 'tin', price: 1350, cost: 1020, minStock: 12, targetStock: 36, desiredEnd: 9, supplierId: 'SUP-01', isPerishable: false, expiryDate: '2027-11-01', batchNo: 'GK-ACK9', active: true, velocity: 'med', shelf: 'Aisle 2 · Bay 4' },
    { id: 'PRD-012', sku: 'CAN-CRB-02', barcode: '742100030026', name: 'Grace Corned Beef Regular (340g)', category: 'Canned & Packaged Goods', unit: 'tin', price: 690, cost: 530, minStock: 18, targetStock: 60, desiredEnd: 31, supplierId: 'SUP-01', isPerishable: false, expiryDate: '2028-01-15', batchNo: 'GK-CB22', active: true, velocity: 'high', shelf: 'Aisle 2 · Bay 4' },
    { id: 'PRD-013', sku: 'CAN-MCK-03', barcode: '742100030033', name: 'Lasco Jack Mackerel in Tomato Sauce (425g)', category: 'Canned & Packaged Goods', unit: 'tin', price: 390, cost: 295, minStock: 20, targetStock: 72, desiredEnd: 38, supplierId: 'SUP-02', isPerishable: false, expiryDate: '2027-12-10', batchNo: 'LSC-MK4', active: true, velocity: 'high', shelf: 'Aisle 2 · Bay 5' },
    { id: 'PRD-014', sku: 'CAN-SRD-04', barcode: '742100030040', name: 'Brunswick Sardines in Soya Oil (106g)', category: 'Canned & Packaged Goods', unit: 'tin', price: 280, cost: 210, minStock: 18, targetStock: 60, desiredEnd: 33, supplierId: 'SUP-01', isPerishable: false, expiryDate: '2028-03-01', batchNo: 'GK-BR11', active: true, velocity: 'med', shelf: 'Aisle 2 · Bay 5' },
    { id: 'PRD-015', sku: 'CAN-CCM-05', barcode: '742100030057', name: 'Grace Coconut Milk Powder (50g)', category: 'Canned & Packaged Goods', unit: 'sachet', price: 165, cost: 120, minStock: 24, targetStock: 96, desiredEnd: 44, supplierId: 'SUP-01', isPerishable: false, expiryDate: '2027-07-19', batchNo: 'GK-CM08', active: true, velocity: 'high', shelf: 'Aisle 2 · Hook 1' },

    // 4. Snacks & Biscuits
    { id: 'PRD-016', sku: 'SNK-EXC-01', barcode: '742100040018', name: 'Excelsior Water Crackers Tough (315g)', category: 'Snacks & Biscuits', unit: 'pack', price: 380, cost: 285, minStock: 16, targetStock: 56, desiredEnd: 27, supplierId: 'SUP-04', isPerishable: false, expiryDate: '2027-03-14', batchNo: 'NAT-WC7', active: true, velocity: 'high', shelf: 'Aisle 3 · Bay 1' },
    { id: 'PRD-017', sku: 'SNK-PLC-02', barcode: '742100040025', name: 'Chippies Salted Plantain Chips (75g)', category: 'Snacks & Biscuits', unit: 'pack', price: 190, cost: 138, minStock: 20, targetStock: 72, desiredEnd: 35, supplierId: 'SUP-12', isPerishable: true, expiryDate: '2027-01-20', batchNo: 'STV-112', active: true, velocity: 'high', shelf: 'Counter Rack A' },
    { id: 'PRD-018', sku: 'SNK-BUL-03', barcode: '742100040032', name: 'Spiced Ginger Bulla Cake (6-Pack)', category: 'Snacks & Biscuits', unit: 'pack', price: 420, cost: 315, minStock: 10, targetStock: 32, desiredEnd: 14, supplierId: 'SUP-12', isPerishable: true, expiryDate: '2026-12-06', batchNo: 'STV-2611', active: true, velocity: 'med', shelf: 'Bakery Stand' },
    { id: 'PRD-019', sku: 'SNK-BTK-04', barcode: '742100040049', name: 'Seprod Butterkist Ginger Biscuits (114g)', category: 'Snacks & Biscuits', unit: 'pack', price: 150, cost: 108, minStock: 20, targetStock: 64, desiredEnd: 39, supplierId: 'SUP-03', isPerishable: false, expiryDate: '2027-04-28', batchNo: 'SEP-BK3', active: true, velocity: 'med', shelf: 'Aisle 3 · Bay 2' },

    // 5. Beverages & Juices
    { id: 'PRD-020', sku: 'BEV-WAT-01', barcode: '742100050017', name: 'Wata Purified Drinking Water (600ml)', category: 'Beverages & Juices', unit: 'bottle', price: 130, cost: 86, minStock: 36, targetStock: 144, desiredEnd: 58, supplierId: 'SUP-05', isPerishable: false, expiryDate: '2027-10-01', batchNo: 'WIS-W19', active: true, velocity: 'high', shelf: 'Chiller 1 · Row 1' },
    { id: 'PRD-021', sku: 'BEV-BIG-02', barcode: '742100050024', name: 'Bigga Fruit Punch Soda (600ml)', category: 'Beverages & Juices', unit: 'bottle', price: 180, cost: 128, minStock: 24, targetStock: 96, desiredEnd: 41, supplierId: 'SUP-05', isPerishable: false, expiryDate: '2027-05-15', batchNo: 'WIS-BG4', active: true, velocity: 'high', shelf: 'Chiller 1 · Row 2' },
    { id: 'PRD-022', sku: 'BEV-TRU-03', barcode: '742100050031', name: 'Tru-Juice Chilled Fresh Orange Juice (1L)', category: 'Beverages & Juices', unit: 'carton', price: 650, cost: 495, minStock: 10, targetStock: 30, desiredEnd: 8, supplierId: 'SUP-09', isPerishable: true, expiryDate: '2026-11-30', batchNo: 'TWC-1120', active: true, velocity: 'med', shelf: 'Chiller 1 · Row 3' },
    { id: 'PRD-023', sku: 'BEV-TNG-04', barcode: '742100050048', name: 'D&G Ting Grapefruit Sparkling (330ml)', category: 'Beverages & Juices', unit: 'bottle', price: 200, cost: 145, minStock: 18, targetStock: 60, desiredEnd: 28, supplierId: 'SUP-05', isPerishable: false, expiryDate: '2027-06-30', batchNo: 'WIS-TG2', active: true, velocity: 'med', shelf: 'Chiller 1 · Row 4' },
    { id: 'PRD-024', sku: 'BEV-MLO-05', barcode: '742100050055', name: 'Nestle Milo Energy Drink Pouch (400g)', category: 'Beverages & Juices', unit: 'pouch', price: 980, cost: 775, minStock: 10, targetStock: 30, desiredEnd: 16, supplierId: 'SUP-01', isPerishable: false, expiryDate: '2027-08-22', batchNo: 'GK-ML05', active: true, velocity: 'med', shelf: 'Aisle 3 · Bay 4' },

    // 6. Dairy & Eggs
    { id: 'PRD-025', sku: 'DAI-BRD-01', barcode: '742100060016', name: 'National Giant Hardough Sliced Bread', category: 'Dairy & Eggs', unit: 'loaf', price: 580, cost: 465, minStock: 12, targetStock: 40, desiredEnd: 6, supplierId: 'SUP-04', isPerishable: true, expiryDate: '2026-12-01', batchNo: 'NAT-1127', active: true, velocity: 'high', shelf: 'Front Bread Rack' },
    { id: 'PRD-026', sku: 'DAI-MLK-02', barcode: '742100060023', name: 'Serge Island UHT Whole Milk (1L)', category: 'Dairy & Eggs', unit: 'carton', price: 490, cost: 375, minStock: 15, targetStock: 48, desiredEnd: 13, supplierId: 'SUP-03', isPerishable: true, expiryDate: '2026-12-04', batchNo: 'SEP-UHT9', active: true, velocity: 'high', shelf: 'Chiller 2 · Row 1' },
    { id: 'PRD-027', sku: 'DAI-LFD-03', barcode: '742100060030', name: 'Lasco Food Drink Vanilla (120g)', category: 'Dairy & Eggs', unit: 'sachet', price: 230, cost: 170, minStock: 24, targetStock: 96, desiredEnd: 51, supplierId: 'SUP-02', isPerishable: false, expiryDate: '2027-09-01', batchNo: 'LSC-FD12', active: true, velocity: 'high', shelf: 'Aisle 1 · Hook 2' },
    { id: 'PRD-028', sku: 'DAI-CHS-04', barcode: '742100060047', name: 'Tastee Processed Cheddar Cheese (250g)', category: 'Dairy & Eggs', unit: 'tin', price: 890, cost: 705, minStock: 10, targetStock: 36, desiredEnd: 15, supplierId: 'SUP-01', isPerishable: true, expiryDate: '2026-12-09', batchNo: 'TST-2610', active: true, velocity: 'med', shelf: 'Counter Display' },
    { id: 'PRD-029', sku: 'DAI-EGG-05', barcode: '742100060054', name: 'Local Farm Grade A Eggs (Dozen)', category: 'Dairy & Eggs', unit: 'dozen', price: 720, cost: 565, minStock: 12, targetStock: 42, desiredEnd: 19, supplierId: 'SUP-06', isPerishable: true, expiryDate: '2026-12-08', batchNo: 'BDC-EG14', active: true, velocity: 'high', shelf: 'Chiller 2 · Row 2' },
    { id: 'PRD-030', sku: 'DAI-MRG-06', barcode: '742100060061', name: 'Chiffon Soft Margarine Tub (454g)', category: 'Dairy & Eggs', unit: 'tub', price: 540, cost: 415, minStock: 10, targetStock: 32, desiredEnd: 18, supplierId: 'SUP-03', isPerishable: true, expiryDate: '2027-02-14', batchNo: 'SEP-CF04', active: true, velocity: 'med', shelf: 'Chiller 2 · Row 3' },

    // 7. Frozen & Chilled Meats
    { id: 'PRD-031', sku: 'FRZ-CHK-01', barcode: '742100070015', name: 'Best Dressed Mixed Chicken Parts (2 kg)', category: 'Frozen & Chilled Meats', unit: 'bag', price: 1680, cost: 1340, minStock: 10, targetStock: 35, desiredEnd: 14, supplierId: 'SUP-06', isPerishable: true, expiryDate: '2027-01-18', batchNo: 'BDC-MP21', active: true, velocity: 'high', shelf: 'Freezer 1 · Bin A' },
    { id: 'PRD-032', sku: 'FRZ-FRK-02', barcode: '742100070022', name: 'Best Dressed Chicken Frankfurters (400g)', category: 'Frozen & Chilled Meats', unit: 'pack', price: 460, cost: 350, minStock: 12, targetStock: 40, desiredEnd: 11, supplierId: 'SUP-06', isPerishable: true, expiryDate: '2026-12-02', batchNo: 'BDC-FK09', active: true, velocity: 'med', shelf: 'Freezer 1 · Bin B' },
    { id: 'PRD-033', sku: 'FRZ-SLT-03', barcode: '742100070039', name: 'Salted Codfish / Saltfish Boneless (225g)', category: 'Frozen & Chilled Meats', unit: 'pack', price: 620, cost: 475, minStock: 14, targetStock: 48, desiredEnd: 21, supplierId: 'SUP-10', isPerishable: true, expiryDate: '2027-02-28', batchNo: 'RFS-SF18', active: true, velocity: 'high', shelf: 'Chiller 2 · Row 4' },

    // 8. Fresh Produce
    { id: 'PRD-034', sku: 'PRD-YAM-01', barcode: '742100080014', name: 'St. Catherine Yellow Yam', category: 'Fresh Produce', unit: 'lb', price: 320, cost: 225, minStock: 20, targetStock: 80, desiredEnd: 34, supplierId: 'SUP-08', isPerishable: true, expiryDate: '2026-12-07', batchNo: 'SCF-1125Y', active: true, velocity: 'high', shelf: 'Produce Crate 1' },
    { id: 'PRD-035', sku: 'PRD-CAL-02', barcode: '742100080021', name: 'Fresh Cut Callaloo Bundle', category: 'Fresh Produce', unit: 'bundle', price: 220, cost: 140, minStock: 10, targetStock: 30, desiredEnd: 7, supplierId: 'SUP-08', isPerishable: true, expiryDate: '2026-11-30', batchNo: 'SCF-1127C', active: true, velocity: 'med', shelf: 'Produce Chiller' },
    { id: 'PRD-036', sku: 'PRD-PLN-03', barcode: '742100080038', name: 'Ripe Frying Plantain', category: 'Fresh Produce', unit: 'lb', price: 240, cost: 165, minStock: 15, targetStock: 55, desiredEnd: 12, supplierId: 'SUP-08', isPerishable: true, expiryDate: '2026-12-01', batchNo: 'SCF-1126P', active: true, velocity: 'high', shelf: 'Produce Crate 2' },
    { id: 'PRD-037', sku: 'PRD-SCB-04', barcode: '742100080045', name: 'Scotch Bonnet Peppers (Quarter lb)', category: 'Fresh Produce', unit: 'pack', price: 180, cost: 115, minStock: 10, targetStock: 30, desiredEnd: 16, supplierId: 'SUP-08', isPerishable: true, expiryDate: '2026-12-04', batchNo: 'SCF-1126S', active: true, velocity: 'med', shelf: 'Produce Basket' },

    // 9. Toiletries & Personal Care
    { id: 'PRD-038', sku: 'TLT-CLG-01', barcode: '742100090013', name: 'Colgate Triple Action Toothpaste (150ml)', category: 'Toiletries & Personal Care', unit: 'tube', price: 480, cost: 360, minStock: 10, targetStock: 36, desiredEnd: 22, supplierId: 'SUP-11', isPerishable: false, expiryDate: '2028-02-01', batchNo: 'KRK-CG04', active: true, velocity: 'med', shelf: 'Aisle 4 · Bay 1' },
    { id: 'PRD-039', sku: 'TLT-PTX-02', barcode: '742100090020', name: 'Protex Antibacterial Bath Soap (110g)', category: 'Toiletries & Personal Care', unit: 'bar', price: 240, cost: 175, minStock: 15, targetStock: 48, desiredEnd: 29, supplierId: 'SUP-11', isPerishable: false, expiryDate: '2028-05-01', batchNo: 'KRK-PX09', active: true, velocity: 'med', shelf: 'Aisle 4 · Bay 1' },
    { id: 'PRD-040', sku: 'TLT-HRB-03', barcode: '742100090037', name: 'Imported Herbal Spa Soap Gift Tin', category: 'Toiletries & Personal Care', unit: 'box', price: 1650, cost: 1290, minStock: 3, targetStock: 8, desiredEnd: 19, supplierId: 'SUP-11', isPerishable: false, expiryDate: '2028-01-01', batchNo: 'KRK-GFT2', active: true, velocity: 'slow', shelf: 'Aisle 4 · Top Shelf' },

    // 10. Cleaning & Household
    { id: 'PRD-041', sku: 'CLN-BRZ-01', barcode: '742100100012', name: 'Breeze Multi-Active Laundry Powder (900g)', category: 'Cleaning & Household', unit: 'pack', price: 680, cost: 520, minStock: 12, targetStock: 40, desiredEnd: 20, supplierId: 'SUP-11', isPerishable: false, expiryDate: null, batchNo: 'KRK-BZ14', active: true, velocity: 'med', shelf: 'Aisle 4 · Bay 3' },
    { id: 'PRD-042', sku: 'CLN-PIN-02', barcode: '742100100029', name: 'Heavy-Duty Pine Disinfectant (3.8L Gallon)', category: 'Cleaning & Household', unit: 'gallon', price: 1950, cost: 1520, minStock: 4, targetStock: 8, desiredEnd: 22, supplierId: 'SUP-11', isPerishable: false, expiryDate: null, batchNo: 'KRK-PN88', active: true, velocity: 'slow', shelf: 'Aisle 4 · Floor Stack' }
  ];

  // Minimal opt-in CRM-lite synthetic customer records
  const customers = [
    { id: 'CUS-01', name: 'Paulette Morrison (Demo)', phone: '+1 (876) 555-0211', consentGiven: true, consentDate: '2026-10-12', loyaltyPoints: 145, preference: 'WhatsApp pickup after 5:15 p.m. commute', totalOrders: 8 },
    { id: 'CUS-02', name: 'Delroy & Sons Cookshop (Demo)', phone: '+1 (876) 555-0224', consentGiven: true, consentDate: '2026-10-19', loyaltyPoints: 390, preference: 'Morning staple pre-order by 7:30 a.m.', totalOrders: 14 },
    { id: 'CUS-03', name: 'Shanice Walters (Demo)', phone: '+1 (876) 555-0238', consentGiven: true, consentDate: '2026-11-03', loyaltyPoints: 80, preference: 'Dairy & school snack bundles', totalOrders: 5 },
    { id: 'CUS-04', name: 'Owen Barnett (Demo)', phone: '+1 (876) 555-0249', consentGiven: true, consentDate: '2026-11-10', loyaltyPoints: 62, preference: 'Saturday morning produce & meat', totalOrders: 4 }
  ];

  // Build 24 trading days from Nov 2, 2026 through Nov 28, 2026 (closed Sundays: Nov 8, 15, 22)
  const tradingDays = [];
  for (let d = 2; d <= 28; d++) {
    const iso = `2026-11-${String(d).padStart(2, '0')}`;
    const dow = new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0 = Sun
    if (dow !== 0) tradingDays.push({ iso, dow });
  }

  // Market-basket templates reflecting real Jamaican shopping habits (for ABC & Market-Basket analysis!)
  const basketArchetypes = [
    // Sunday/Weekend dinner prep bought Fri/Sat: Rice + Red Peas + Coconut Milk + Chicken + Scotch Bonnet
    { weight: 16, items: [['PRD-002', 3, 5], ['PRD-006', 1, 2], ['PRD-015', 2, 3], ['PRD-031', 1, 1], ['PRD-037', 1, 1]] },
    // Traditional Ackee & Saltfish breakfast: Ackee + Saltfish + Flour + Cooking Oil + Bread
    { weight: 12, items: [['PRD-011', 1, 2], ['PRD-033', 1, 2], ['PRD-001', 2, 4], ['PRD-007', 1, 1], ['PRD-025', 1, 1]] },
    // Morning commuter / school lunch: Hardough Bread + Serge Milk + Tastee Cheese or Margarine + Plantain Chips + Wata
    { weight: 22, items: [['PRD-025', 1, 2], ['PRD-026', 1, 2], ['PRD-028', 1, 1], ['PRD-017', 2, 3], ['PRD-020', 1, 2]] },
    // Quick weekday meal: Corned Beef or Mackerel + White Rice + Ketchup + Bigga
    { weight: 18, items: [['PRD-012', 1, 2], ['PRD-013', 1, 2], ['PRD-002', 2, 4], ['PRD-008', 1, 1], ['PRD-021', 1, 2]] },
    // Porridge & breakfast staples: Oats or Cornmeal + Brown Sugar + Lasco Food Drink + Water Crackers
    { weight: 15, items: [['PRD-004', 1, 2], ['PRD-005', 1, 2], ['PRD-003', 1, 2], ['PRD-027', 2, 4], ['PRD-016', 1, 2]] },
    // Boiled food & greens: Yellow Yam + Callaloo + Ripe Plantain + Eggs + Frankfurters
    { weight: 14, items: [['PRD-034', 2, 4], ['PRD-035', 1, 2], ['PRD-036', 2, 3], ['PRD-029', 1, 1], ['PRD-032', 1, 2]] },
    // Household & toiletries top-up: Breeze + Colgate + Protex + Wata + Ginger Biscuits
    { weight: 10, items: [['PRD-041', 1, 1], ['PRD-038', 1, 1], ['PRD-039', 1, 2], ['PRD-020', 1, 2], ['PRD-019', 1, 2]] },
    // Refreshment / snack run: Ting + Tru-Juice + Bulla + Tastee Cheese
    { weight: 11, items: [['PRD-023', 1, 2], ['PRD-022', 1, 1], ['PRD-018', 1, 1], ['PRD-028', 1, 1]] }
  ];

  const weightedArchetypes = [];
  for (const a of basketArchetypes) {
    for (let i = 0; i < a.weight; i++) weightedArchetypes.push(a);
  }

  const productMap = new Map(productSpecs.map((p) => [p.id, p]));
  const soldTotals = new Map(productSpecs.map((p) => [p.id, 0]));

  const transactions = [];
  let txCounter = 1001;

  for (const { iso, dow } of tradingDays) {
    // Higher foot traffic on Friday (5) and Saturday (6)
    const baseTx = dow === 6 ? 15 : dow === 5 ? 13 : dow === 1 ? 10 : 9;
    const txCount = baseTx + randInt(-1, 2);

    for (let t = 0; t < txCount; t++) {
      const arch = pick(weightedArchetypes);
      const chosenMap = new Map();

      for (const [pid, minQ, maxQ] of arch.items) {
        if (rand() < 0.78) {
          chosenMap.set(pid, randInt(minQ, maxQ));
        }
      }
      // Occasionally sprinkle Milo, Sardines, Margarine, Jerk, or one of the 3 slow movers
      if (rand() < 0.16) chosenMap.set('PRD-014', randInt(1, 2));
      if (rand() < 0.14) chosenMap.set('PRD-024', 1);
      if (rand() < 0.16) chosenMap.set('PRD-030', 1);
      if (rand() < 0.08) chosenMap.set('PRD-009', 1);

      if (chosenMap.size === 0) {
        chosenMap.set('PRD-020', 2);
        chosenMap.set('PRD-017', 1);
      }

      const hour = 7 + Math.floor((t / txCount) * 12) + (t % 2 === 0 ? 0 : 0);
      const minute = randInt(2, 57);
      const timeStr = `${String(Math.min(19, hour)).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

      const lineItems = [];
      let subtotal = 0;
      let costTotal = 0;
      for (const [pid, qty] of chosenMap.entries()) {
        const p = productMap.get(pid);
        const lineTotal = p.price * qty;
        subtotal += lineTotal;
        costTotal += p.cost * qty;
        soldTotals.set(pid, soldTotals.get(pid) + qty);
        lineItems.push({
          productId: pid,
          sku: p.sku,
          name: p.name,
          unit: p.unit,
          qty,
          unitPrice: p.price,
          unitCost: p.cost,
          lineTotal
        });
      }

      const paymentRoll = rand();
      const paymentType = paymentRoll < 0.68 ? 'Cash (JMD)' : paymentRoll < 0.90 ? 'Debit Card (POS)' : 'Lynk Mobile Wallet';
      const customer = rand() < 0.18 ? pick(customers) : null;

      transactions.push({
        id: `TX-${txCounter++}`,
        receiptNo: `IF-${iso.replace(/-/g, '')}-${String(t + 1).padStart(3, '0')}`,
        date: iso,
        time: timeStr,
        timestamp: `${iso}T${timeStr}:00-05:00`,
        cashier: t % 3 === 0 ? 'Marcia Campbell' : 'Keisha Brown',
        customerId: customer ? customer.id : null,
        customerName: customer ? customer.name : 'Walk-in Customer',
        lineItems,
        subtotal,
        discount: 0,
        taxIncludedNote: 'Shelf price incl. GCT where applicable',
        total: subtotal,
        costTotal,
        paymentType,
        channel: 'In-Store POS',
        syncedFromOffline: false
      });
    }
  }

  // Explicitly ensure our 3 slow movers have tiny realistic 28-day sales (2–3 units total)
  const slowMoversSeed = [
    { pid: 'PRD-010', dates: ['2026-11-07', '2026-11-19', '2026-11-26'] },
    { pid: 'PRD-040', dates: ['2026-11-11', '2026-11-24'] },
    { pid: 'PRD-042', dates: ['2026-11-05', '2026-11-14', '2026-11-25'] }
  ];
  for (const sm of slowMoversSeed) {
    const p = productMap.get(sm.pid);
    for (const d of sm.dates) {
      const tx = transactions.find((x) => x.date === d);
      if (tx && !tx.lineItems.some((li) => li.productId === sm.pid)) {
        tx.lineItems.push({
          productId: sm.pid,
          sku: p.sku,
          name: p.name,
          unit: p.unit,
          qty: 1,
          unitPrice: p.price,
          unitCost: p.cost,
          lineTotal: p.price
        });
        tx.subtotal += p.price;
        tx.total += p.price;
        tx.costTotal += p.cost;
        soldTotals.set(sm.pid, soldTotals.get(sm.pid) + 1);
      }
    }
  }

  // Seed historical Cycle Counts & Stock Adjustments so inventory variance & accuracy % are demonstrable immediately
  const seededAdjustments = [
    { id: 'CC-101', date: '2026-11-14', time: '19:30', productId: 'PRD-035', change: -2, reason: 'Cycle Count Variance: Wilted callaloo leaves culled at close', user: 'Andre Daley', approvedBy: 'Marcia Campbell', expectedBefore: 16, actualCounted: 14 },
    { id: 'CC-102', date: '2026-11-21', time: '19:20', productId: 'PRD-001', change: -3, reason: 'Cycle Count Variance: Bulk flour scale spillage & bag tare loss', user: 'Andre Daley', approvedBy: 'Marcia Campbell', expectedBefore: 48, actualCounted: 45 },
    { id: 'CC-103', date: '2026-11-25', time: '18:45', productId: 'PRD-029', change: -1, reason: 'Damaged Stock: Cracked egg carton noted during shelf restock', user: 'Andre Daley', approvedBy: 'Marcia Campbell', expectedBefore: 24, actualCounted: 23 },
    { id: 'CC-104', date: '2026-11-27', time: '19:15', productId: 'PRD-020', change: 0, reason: 'Scheduled Cycle Count: Chiller 1 Wata count matched system exactly', user: 'Andre Daley', approvedBy: 'Marcia Campbell', expectedBefore: 66, actualCounted: 66 },
    { id: 'CC-105', date: '2026-11-27', time: '19:25', productId: 'PRD-012', change: 1, reason: 'Cycle Count Variance: Unpacked tin found in backroom case', user: 'Andre Daley', approvedBy: 'Marcia Campbell', expectedBefore: 34, actualCounted: 35 }
  ];

  // Seed mid-month Purchase Orders & Deliveries so Receiving, Partial Delivery, Pending Approval, and Movements all reconcile!
  // For every product: openingStock + receivedTotal - soldTotal + adjustmentTotal === desiredEnd!
  const midMonthReceivedMap = new Map(productSpecs.map((p) => [p.id, 0]));
  const purchaseOrders = [
    {
      id: 'PO-2026-081',
      supplierId: 'SUP-07',
      supplierName: 'Derrimon Bulk Staples Trading (Demo)',
      status: 'received',
      createdAt: '2026-11-12T09:15:00-05:00',
      createdBy: 'Marcia Campbell',
      approvedBy: 'Marcia Campbell',
      receivedAt: '2026-11-14T10:30:00-05:00',
      notes: 'Mid-month staple replenishment',
      items: [
        { productId: 'PRD-001', name: 'Counter Baking Flour (Bulk)', suggestedQty: 100, requestedQty: 100, receivedQty: 100, unitCost: 78 },
        { productId: 'PRD-002', name: 'Parboiled White Rice (Bulk)', suggestedQty: 120, requestedQty: 120, receivedQty: 120, unitCost: 104 },
        { productId: 'PRD-003', name: 'Jamaica Gold Brown Sugar (2 lb)', suggestedQty: 48, requestedQty: 48, receivedQty: 48, unitCost: 275 }
      ]
    },
    {
      id: 'PO-2026-082',
      supplierId: 'SUP-05',
      supplierName: 'Wisynco Group Lakes Pen (Demo)',
      status: 'received',
      createdAt: '2026-11-16T08:40:00-05:00',
      createdBy: 'Marcia Campbell',
      approvedBy: 'Marcia Campbell',
      receivedAt: '2026-11-17T14:10:00-05:00',
      notes: 'Beverage chiller restock',
      items: [
        { productId: 'PRD-020', name: 'Wata Purified Drinking Water (600ml)', suggestedQty: 96, requestedQty: 96, receivedQty: 96, unitCost: 86 },
        { productId: 'PRD-021', name: 'Bigga Fruit Punch Soda (600ml)', suggestedQty: 72, requestedQty: 72, receivedQty: 72, unitCost: 128 }
      ]
    },
    {
      id: 'PO-2026-083',
      supplierId: 'SUP-03',
      supplierName: 'Seprod Distribution Route (Demo)',
      status: 'partially_received',
      createdAt: '2026-11-24T11:00:00-05:00',
      createdBy: 'Marcia Campbell',
      approvedBy: 'Marcia Campbell',
      receivedAt: '2026-11-26T13:20:00-05:00',
      notes: 'Partial delivery logged: 18 of 36 Serge UHT Milk cartons delivered; remaining 18 on backorder ready to receive in demo.',
      items: [
        { productId: 'PRD-026', name: 'Serge Island UHT Whole Milk (1L)', suggestedQty: 36, requestedQty: 36, receivedQty: 18, unitCost: 375 },
        { productId: 'PRD-007', name: 'Eve Vegetable Cooking Oil (500ml)', suggestedQty: 36, requestedQty: 36, receivedQty: 24, unitCost: 365 }
      ]
    },
    {
      id: 'PO-2026-084',
      supplierId: 'SUP-04',
      supplierName: 'National Bakery St. Catherine Van (Demo)',
      status: 'sent',
      createdAt: '2026-11-28T08:10:00-05:00',
      createdBy: 'Marcia Campbell',
      approvedBy: 'Marcia Campbell',
      receivedAt: null,
      notes: 'Approved & dispatched to route van — ready to record delivery arrival in live walkthrough!',
      items: [
        { productId: 'PRD-025', name: 'National Giant Hardough Sliced Bread', suggestedQty: 30, requestedQty: 30, receivedQty: 0, unitCost: 465 },
        { productId: 'PRD-016', name: 'Excelsior Water Crackers Tough (315g)', suggestedQty: 24, requestedQty: 24, receivedQty: 0, unitCost: 285 }
      ]
    },
    {
      id: 'PO-2026-085',
      supplierId: 'SUP-01',
      supplierName: 'GraceKennedy Foods Distribution (Demo)',
      status: 'draft',
      createdAt: '2026-11-28T11:15:00-05:00',
      createdBy: 'System Low-Stock / Forecast Advisory',
      approvedBy: null,
      receivedAt: null,
      notes: 'Advisory reorder suggestion triggered by Grace Ackee dropping below minimum stock (9 <= 12). Pending Owner/Manager review — never auto-sent.',
      items: [
        { productId: 'PRD-011', name: 'Grace Ackee in Brine (540g)', suggestedQty: 27, requestedQty: 27, receivedQty: 0, unitCost: 1020 },
        { productId: 'PRD-015', name: 'Grace Coconut Milk Powder (50g)', suggestedQty: 48, requestedQty: 48, receivedQty: 0, unitCost: 120 }
      ]
    }
  ];

  for (const po of purchaseOrders) {
    for (const item of po.items) {
      if (item.receivedQty > 0) {
        midMonthReceivedMap.set(item.productId, midMonthReceivedMap.get(item.productId) + item.receivedQty);
      }
    }
  }

  const adjTotals = new Map(productSpecs.map((p) => [p.id, 0]));
  for (const adj of seededAdjustments) {
    adjTotals.set(adj.productId, adjTotals.get(adj.productId) + adj.change);
  }

  // Compute exact openingStock so: openingStock + received - sold + adjustments === desiredEnd
  const products = productSpecs.map((spec) => {
    const sold = soldTotals.get(spec.id) || 0;
    const rec = midMonthReceivedMap.get(spec.id) || 0;
    const adj = adjTotals.get(spec.id) || 0;
    const openingStock = spec.desiredEnd + sold - rec - adj;
    return {
      id: spec.id,
      sku: spec.sku,
      barcode: spec.barcode,
      name: spec.name,
      category: spec.category,
      unit: spec.unit,
      price: spec.price,
      cost: spec.cost,
      openingStock,
      qtyOnHand: spec.desiredEnd,
      minStock: spec.minStock,
      targetStock: spec.targetStock,
      supplierId: spec.supplierId,
      isPerishable: spec.isPerishable,
      expiryDate: spec.expiryDate,
      batchNo: spec.batchNo,
      active: spec.active,
      shelf: spec.shelf
    };
  });

  // Also add 1 explicitly inactive legacy product record (43rd record or keep 42 active + 1 inactive = 43 total)
  products.push({
    id: 'PRD-043',
    sku: 'CLN-WAX-99',
    barcode: '742100100098',
    name: 'Red Floor Paste Wax Tin (Discontinued SKU)',
    category: 'Cleaning & Household',
    unit: 'tin',
    price: 950,
    cost: 740,
    openingStock: 0,
    qtyOnHand: 0,
    minStock: 0,
    targetStock: 0,
    supplierId: 'SUP-11',
    isPerishable: false,
    expiryDate: null,
    batchNo: 'LEG-2025',
    active: false,
    shelf: 'Archived SKU'
  });

  // Construct complete chronological Inventory Movements ledger that reconciles 100%
  const movements = [];
  let movCounter = 5001;

  // 1) Receiving movements from POs
  for (const po of purchaseOrders) {
    if (po.receivedAt) {
      for (const item of po.items) {
        if (item.receivedQty > 0) {
          movements.push({
            id: `MOV-${movCounter++}`,
            type: 'RECEIVING',
            productId: item.productId,
            productName: item.name,
            qtyChange: item.receivedQty,
            timestamp: po.receivedAt,
            user: 'Andre Daley',
            reason: po.status === 'partially_received' ? `Partial PO delivery (${po.id})` : `Supplier PO delivery (${po.id})`,
            referenceId: po.id
          });
        }
      }
    }
  }

  // 2) Sale movements from all transactions
  for (const tx of transactions) {
    for (const li of tx.lineItems) {
      movements.push({
        id: `MOV-${movCounter++}`,
        type: 'SALE',
        productId: li.productId,
        productName: li.name,
        qtyChange: -li.qty,
        timestamp: tx.timestamp,
        user: tx.cashier,
        reason: `POS Checkout (${tx.paymentType})`,
        referenceId: tx.id
      });
    }
  }

  // 3) Cycle count & stock adjustment movements
  const cycleCounts = seededAdjustments.map((cc) => {
    const p = products.find((x) => x.id === cc.productId);
    if (cc.change !== 0) {
      movements.push({
        id: `MOV-${movCounter++}`,
        type: 'CYCLE_COUNT',
        productId: cc.productId,
        productName: p.name,
        qtyChange: cc.change,
        timestamp: `${cc.date}T${cc.time}:00-05:00`,
        user: cc.user,
        reason: cc.reason,
        referenceId: cc.id
      });
    }
    return {
      id: cc.id,
      date: cc.date,
      timestamp: `${cc.date}T${cc.time}:00-05:00`,
      productId: cc.productId,
      productName: p.name,
      sku: p.sku,
      expectedQty: cc.expectedBefore,
      actualQty: cc.actualCounted,
      variance: cc.change,
      reason: cc.reason,
      countedBy: cc.user,
      approvedBy: cc.approvedBy,
      status: 'approved'
    };
  });

  movements.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  // Seed WhatsApp Pre-Order & Customer Handoff Queue (Simulated Sandbox)
  const whatsappOrders = [
    {
      id: 'WA-1041',
      customerName: 'Paulette Morrison (Demo)',
      customerPhone: '+1 (876) 555-0211',
      consentOptIn: true,
      createdAt: '2026-11-28T10:18:00-05:00',
      pickupWindow: 'Today · 5:15 p.m. – 5:45 p.m.',
      status: 'ready_for_pickup',
      assignedStaff: 'Keisha Brown',
      notes: 'Commuter pickup bag — keep Serge Milk chilled until arrival.',
      items: [
        { productId: 'PRD-002', name: 'Parboiled White Rice (Bulk)', qty: 4, unitPrice: 145, unit: 'lb' },
        { productId: 'PRD-026', name: 'Serge Island UHT Whole Milk (1L)', qty: 2, unitPrice: 490, unit: 'carton' },
        { productId: 'PRD-012', name: 'Grace Corned Beef Regular (340g)', qty: 2, unitPrice: 690, unit: 'tin' }
      ],
      estimatedTotal: 4 * 145 + 2 * 490 + 2 * 690,
      transcript: [
        { sender: 'customer', time: '10:16 a.m.', text: 'Good morning Island Fresh, do you have Grace Corned Beef and Serge box milk in stock today?' },
        { sender: 'bot', time: '10:16 a.m.', text: 'Good morning! [Simulated Bot Lookup] Yes — Grace Corned Beef (340g) is J$690 (31 in stock) and Serge Island UHT Milk (1L) is J$490 (13 in stock, low-stock threshold). Would you like to reserve a pickup pre-order at 42 Burke Road?' },
        { sender: 'customer', time: '10:17 a.m.', text: 'Yes please: 4 lb Parboiled Rice, 2 Serge Milk, and 2 Grace Corned Beef for pickup at 5:15 p.m.' },
        { sender: 'bot', time: '10:18 a.m.', text: 'Pre-order WA-1041 logged for Paulette Morrison (Est. J$2,940). Handed off to Cashier Keisha Brown to pack and confirm shelf availability.' },
        { sender: 'staff', time: '10:24 a.m.', text: 'Hi Miss Paulette, Keisha here — your bag is packed and tagged WA-1041, milk in Chiller 2 until you reach at 5:15 p.m. Pay cash or card at the pickup counter.' }
      ]
    },
    {
      id: 'WA-1042',
      customerName: 'Delroy & Sons Cookshop (Demo)',
      customerPhone: '+1 (876) 555-0224',
      consentOptIn: true,
      createdAt: '2026-11-28T11:32:00-05:00',
      pickupWindow: 'Today · 1:00 p.m. – 1:30 p.m.',
      status: 'pending_staff_review',
      assignedStaff: 'Unassigned (Counter Queue)',
      notes: 'Cookshop lunch rush top-up — verify flour & cooking oil availability before confirming.',
      items: [
        { productId: 'PRD-001', name: 'Counter Baking Flour (Bulk)', qty: 10, unitPrice: 110, unit: 'lb' },
        { productId: 'PRD-007', name: 'Eve Vegetable Cooking Oil (500ml)', qty: 3, unitPrice: 480, unit: 'bottle' },
        { productId: 'PRD-034', name: 'St. Catherine Yellow Yam', qty: 6, unitPrice: 320, unit: 'lb' }
      ],
      estimatedTotal: 10 * 110 + 3 * 480 + 6 * 320,
      transcript: [
        { sender: 'customer', time: '11:31 a.m.', text: 'Afternoon, need 10 lb counter flour, 3 Eve oil 500ml, and 6 lb yellow yam for 1pm pickup.' },
        { sender: 'bot', time: '11:32 a.m.', text: 'Pre-order request WA-1042 captured (Est. J$4,460). Note: Counter Flour (18 lb left) and Eve Oil (14 left) are near low-stock level, so a staff member is confirming your exact bag now.' }
      ]
    }
  ];

  // Signature Element data (`sell-out-strip` / `Charts.timeStrip`):
  // Tracks when priority staples crossed low-stock threshold or ran out today vs last Saturday (Nov 21)
  const thresholdTimeStrip = [
    { label: 'National Hardough Bread', at: '11:20', value: '11:20', compare: '10:35', note: '45 m later than last Sat' },
    { label: 'Grace Ackee (540g)', at: '12:10', value: '12:10', compare: '13:00', note: '50 m earlier than last Sat' },
    { label: 'Counter Baking Flour', at: '13:15', value: '13:15', compare: '12:30', note: '45 m later than last Sat' },
    { label: 'Serge UHT Whole Milk', at: '14:05', value: '14:05', compare: '14:50', note: '45 m earlier than last Sat' },
    { label: 'Eve Cooking Oil (500ml)', at: '15:10', value: '15:10', compare: '16:00', note: '50 m earlier than last Sat' }
  ];

  // Escalations from AI Chatbot when customer asks something outside grounded knowledge
  const chatbotEscalations = [
    {
      id: 'ESC-301',
      createdAt: '2026-11-28T09:42:00-05:00',
      customerContact: '+1 (876) 555-0299 (Opt-in)',
      question: 'Can I open a 30-day credit account for my catering business and get delivery to Portmore?',
      reason: 'Out of chatbot policy scope (store credit terms & out-of-town delivery require Owner review)',
      status: 'pending_owner'
    }
  ];

  const db = {
    meta: {
      generatedAt: '2026-11-28T16:00:00-05:00',
      version: '1.0.0',
      syntheticDisclaimer: 'ALL RECORDS ARE SYNTHETIC DEMO DATA FOR ACADEMIC SYMPOSIUM EVALUATION. NOT REAL COMPANY RESULTS.'
    },
    storeProfile,
    roles,
    suppliers,
    products,
    customers,
    transactions,
    movements,
    purchaseOrders,
    cycleCounts,
    whatsappOrders,
    thresholdTimeStrip,
    chatbotEscalations
  };

  verifyDatasetIntegrity(db);
  return db;
}

export function verifyDatasetIntegrity(db) {
  const movSums = new Map();
  for (const m of db.movements) {
    movSums.set(m.productId, (movSums.get(m.productId) || 0) + m.qtyChange);
  }

  for (const p of db.products) {
    const delta = movSums.get(p.id) || 0;
    const expected = p.openingStock + delta;
    if (expected !== p.qtyOnHand) {
      throw new Error(`Reconciliation error on ${p.id} (${p.name}): opening ${p.openingStock} + movements ${delta} = ${expected}, but qtyOnHand is ${p.qtyOnHand}`);
    }
  }

  for (const tx of db.transactions) {
    const lineSum = tx.lineItems.reduce((acc, li) => acc + li.qty * li.unitPrice, 0);
    if (lineSum !== tx.subtotal || tx.subtotal - tx.discount !== tx.total) {
      throw new Error(`Transaction math mismatch on ${tx.id}: lineSum=${lineSum}, subtotal=${tx.subtotal}, total=${tx.total}`);
    }
  }

  return {
    ok: true,
    productCount: db.products.length,
    activeProductCount: db.products.filter((p) => p.active).length,
    supplierCount: db.suppliers.length,
    transactionCount: db.transactions.length,
    movementCount: db.movements.length,
    poCount: db.purchaseOrders.length
  };
}

// If executed directly via `node data/seed-generator.mjs`, write `data/store-db.json`
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const db = generateSeedDatabase();
  const outPath = path.join(__dirname, 'store-db.json');
  fs.writeFileSync(outPath, JSON.stringify(db, null, 2), 'utf8');
  const stats = verifyDatasetIntegrity(db);
  console.log('Seeded store-db.json successfully & verified 100% mathematical reconciliation:', stats);
}

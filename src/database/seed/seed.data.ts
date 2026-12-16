import { PrepStation } from '../../common/enums';

export const seedCategories = [
  { name: 'Starters', sortOrder: 1 },
  { name: 'Mains', sortOrder: 2 },
  { name: 'Drinks', sortOrder: 3 },
  { name: 'Desserts', sortOrder: 4 },
] as const;

export const seedMenuItems = [
  {
    categoryName: 'Starters',
    name: 'Caesar Salad',
    description: 'Romaine, parmesan, croutons',
    price: 8.5,
    prepStation: PrepStation.PANTRY,
    prepTimeMinutes: 8,
    imageUrl:
      'https://images.unsplash.com/photo-1546793665-c74683f339c1?auto=format&fit=crop&w=600&q=80',
  },
  {
    categoryName: 'Starters',
    name: 'Soup of the Day',
    description: 'Chef daily soup',
    price: 6.0,
    prepStation: PrepStation.PANTRY,
    prepTimeMinutes: 5,
    imageUrl:
      'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=600&q=80',
  },
  {
    categoryName: 'Mains',
    name: 'Grilled Chicken',
    description: 'Herb marinade with seasonal sides',
    price: 14.5,
    prepStation: PrepStation.GRILL,
    prepTimeMinutes: 18,
    imageUrl:
      'https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=600&q=80',
  },
  {
    categoryName: 'Mains',
    name: 'Beef Burger',
    description: 'Angus beef, cheddar, fries',
    price: 13.0,
    prepStation: PrepStation.GRILL,
    prepTimeMinutes: 15,
    imageUrl:
      'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',
  },
  {
    categoryName: 'Mains',
    name: 'Fish & Chips',
    description: 'Beer-battered cod',
    price: 12.5,
    prepStation: PrepStation.FRYER,
    prepTimeMinutes: 14,
    imageUrl:
      'https://images.unsplash.com/photo-1579208030886-b937da0925dc?auto=format&fit=crop&w=600&q=80',
  },
  {
    categoryName: 'Drinks',
    name: 'Fresh Lemonade',
    description: 'House-made lemonade',
    price: 3.5,
    prepStation: PrepStation.BAR,
    prepTimeMinutes: 3,
    imageUrl:
      'https://images.unsplash.com/photo-1523677011783-c91d1bbe2fdc?auto=format&fit=crop&w=600&q=80',
  },
  {
    categoryName: 'Drinks',
    name: 'Espresso',
    description: 'Single shot',
    price: 2.5,
    prepStation: PrepStation.BAR,
    prepTimeMinutes: 2,
    imageUrl:
      'https://images.unsplash.com/photo-1510590337019-5ef8d3d32116?auto=format&fit=crop&w=600&q=80',
  },
  {
    categoryName: 'Desserts',
    name: 'Chocolate Brownie',
    description: 'Warm brownie with ice cream',
    price: 7.0,
    prepStation: PrepStation.DESSERT,
    prepTimeMinutes: 6,
    imageUrl:
      'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=600&q=80',
  },
] as const;

export const seedTables = [
  {
    name: 'T1',
    capacity: 2,
    floorX: 40,
    floorY: 40,
    floorWidth: 80,
    floorHeight: 80,
    floorSection: 1,
  },
  {
    name: 'T2',
    capacity: 4,
    floorX: 160,
    floorY: 40,
    floorWidth: 100,
    floorHeight: 100,
    floorSection: 1,
  },
  {
    name: 'T3',
    capacity: 4,
    floorX: 300,
    floorY: 40,
    floorWidth: 100,
    floorHeight: 100,
    floorSection: 1,
  },
  {
    name: 'T4',
    capacity: 6,
    floorX: 40,
    floorY: 180,
    floorWidth: 140,
    floorHeight: 120,
    floorSection: 2,
  },
  {
    name: 'T5',
    capacity: 8,
    floorX: 220,
    floorY: 180,
    floorWidth: 160,
    floorHeight: 120,
    floorSection: 2,
  },
] as const;

export const seedSuppliers = [
  { name: 'Fresh Farms', contactName: 'Abebe', phone: '+251911000001' },
  { name: 'Ocean Catch', contactName: 'Sara', phone: '+251911000002' },
  { name: 'Green Valley', contactName: 'Tigist', phone: '+251911000003' },
  { name: 'Bakery Co', contactName: 'Daniel', phone: '+251911000004' },
  { name: 'Roast House', contactName: 'Yonas', phone: '+251911000005' },
  { name: 'Sweet Supply', contactName: 'Hana', phone: '+251911000006' },
  { name: 'Kitchen Depot', contactName: 'Mulugeta', phone: '+251911000007' },
] as const;

export const seedIngredients = [
  {
    name: 'Chicken Breast',
    unit: 'kg',
    quantityOnHand: 20,
    reorderThreshold: 5,
    reorderQuantity: 15,
    unitCost: 8.5,
    supplierName: 'Fresh Farms',
  },
  {
    name: 'Ground Beef',
    unit: 'kg',
    quantityOnHand: 15,
    reorderThreshold: 4,
    reorderQuantity: 12,
    unitCost: 9.2,
    supplierName: 'Fresh Farms',
  },
  {
    name: 'Cod Fillet',
    unit: 'kg',
    quantityOnHand: 10,
    reorderThreshold: 3,
    reorderQuantity: 8,
    unitCost: 12.0,
    supplierName: 'Ocean Catch',
  },
  {
    name: 'Romaine Lettuce',
    unit: 'kg',
    quantityOnHand: 8,
    reorderThreshold: 2,
    reorderQuantity: 6,
    unitCost: 3.5,
    supplierName: 'Green Valley',
  },
  {
    name: 'Burger Bun',
    unit: 'pcs',
    quantityOnHand: 80,
    reorderThreshold: 20,
    reorderQuantity: 60,
    unitCost: 0.35,
    supplierName: 'Bakery Co',
  },
  {
    name: 'Potato',
    unit: 'kg',
    quantityOnHand: 30,
    reorderThreshold: 8,
    reorderQuantity: 25,
    unitCost: 1.2,
    supplierName: 'Green Valley',
  },
  {
    name: 'Lemon',
    unit: 'kg',
    quantityOnHand: 5,
    reorderThreshold: 1.5,
    reorderQuantity: 4,
    unitCost: 2.8,
    supplierName: 'Green Valley',
  },
  {
    name: 'Coffee Beans',
    unit: 'kg',
    quantityOnHand: 4,
    reorderThreshold: 1,
    reorderQuantity: 3,
    unitCost: 18.0,
    supplierName: 'Roast House',
  },
  {
    name: 'Chocolate',
    unit: 'kg',
    quantityOnHand: 6,
    reorderThreshold: 1.5,
    reorderQuantity: 4,
    unitCost: 7.5,
    supplierName: 'Sweet Supply',
  },
  {
    name: 'Cooking Oil',
    unit: 'l',
    quantityOnHand: 12,
    reorderThreshold: 3,
    reorderQuantity: 10,
    unitCost: 2.4,
    supplierName: 'Kitchen Depot',
  },
] as const;

export const seedCustomers = [
  {
    name: 'Lidya Bekele',
    phone: '+251911111111',
    email: 'lidya@example.com',
  },
  {
    name: 'Samuel Tadesse',
    phone: '+251922222222',
    email: 'samuel@example.com',
  },
] as const;

export const seedRecipes = [
  {
    menuItemName: 'Caesar Salad',
    instructions: 'Toss romaine with dressing and finish with cheese.',
    ingredients: [{ ingredientName: 'Romaine Lettuce', quantity: 0.15 }],
  },
  {
    menuItemName: 'Grilled Chicken',
    instructions: 'Season and grill until cooked through.',
    ingredients: [{ ingredientName: 'Chicken Breast', quantity: 0.25 }],
  },
  {
    menuItemName: 'Beef Burger',
    instructions: 'Grill patty, toast bun, assemble with toppings.',
    ingredients: [
      { ingredientName: 'Ground Beef', quantity: 0.18 },
      { ingredientName: 'Burger Bun', quantity: 1 },
      { ingredientName: 'Potato', quantity: 0.2 },
    ],
  },
  {
    menuItemName: 'Fish & Chips',
    instructions: 'Batter fish, fry with chips.',
    ingredients: [
      { ingredientName: 'Cod Fillet', quantity: 0.22 },
      { ingredientName: 'Potato', quantity: 0.25 },
      { ingredientName: 'Cooking Oil', quantity: 0.05 },
    ],
  },
  {
    menuItemName: 'Fresh Lemonade',
    instructions: 'Juice lemons and mix with syrup and water.',
    ingredients: [{ ingredientName: 'Lemon', quantity: 0.08 }],
  },
  {
    menuItemName: 'Espresso',
    instructions: 'Pull a single espresso shot.',
    ingredients: [{ ingredientName: 'Coffee Beans', quantity: 0.018 }],
  },
  {
    menuItemName: 'Chocolate Brownie',
    instructions: 'Bake and serve warm.',
    ingredients: [{ ingredientName: 'Chocolate', quantity: 0.06 }],
  },
] as const;

export const seedStaff = [
  {
    name: 'Maya Manager',
    email: 'manager@restaurant.local',
    password: 'password123',
    role: 'manager' as const,
    hourlyRate: 22,
  },
  {
    name: 'Chris Cashier',
    email: 'cashier@restaurant.local',
    password: 'password123',
    role: 'cashier' as const,
    hourlyRate: 15,
  },
  {
    name: 'Wendy Waiter',
    email: 'waiter@restaurant.local',
    password: 'password123',
    role: 'waiter' as const,
    hourlyRate: 12,
  },
  {
    name: 'Charlie Chef',
    email: 'chef@restaurant.local',
    password: 'password123',
    role: 'chef' as const,
    hourlyRate: 18,
  },
  {
    name: 'Bella Barista',
    email: 'barista@restaurant.local',
    password: 'password123',
    role: 'barista' as const,
    hourlyRate: 13,
  },
] as const;

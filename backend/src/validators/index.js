const { z } = require('zod');

const adminLoginSchema = z.object({
  email: z.string().trim().min(2, 'Email ou nom d’utilisateur requis').max(150),
  password: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères'),
});

const variantSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  label: z.string().trim().min(1, 'Libellé de variante requis').max(100),
  sku: z.string().optional().nullable(),
  price: z.coerce.number().positive('Le prix de la variante doit être > 0'),
  discount_price: z.coerce.number().positive('Le prix remisé doit être positif').nullable().optional(),
  stock_quantity: z.coerce.number().int().min(0, 'Le stock ne peut pas être négatif').default(0),
  is_active: z.coerce.boolean().default(true),
});

const productSchema = z.object({
  category_id: z.coerce.number().int().positive('La catégorie est obligatoire'),
  country_id: z.coerce.number().int().positive().nullable().optional(),
  name: z.string().min(2, 'Le nom du produit est trop court').max(200),
  description: z.string().optional().default(''),
  short_description: z.string().max(500).optional().default(''),
  usage_routine: z.string().optional().nullable().default(''),
  key_ingredients: z.string().optional().nullable().default(''),
  price: z.coerce.number().positive('Le prix de vente doit être supérieur à 0'),
  discount_price: z.coerce.number().positive('Le prix remisé doit être positif').nullable().optional(),
  cost_price: z.coerce.number().min(0, 'Le coût d\'achat doit être >= 0').default(0),
  stock_quantity: z.coerce.number().int().min(0, 'Le stock ne peut pas être négatif').default(0),
  sku: z.string().optional().nullable(),
  is_active: z.coerce.boolean().default(true),
  is_featured: z.coerce.boolean().default(false),
  is_pack: z.coerce.boolean().default(false),
  pack_items: z
    .array(
      z.object({
        product_id: z.coerce.number().int().positive(),
        quantity: z.coerce.number().int().positive().max(50).default(1),
      })
    )
    .optional(),
  images: z
    .array(z.string().trim().refine((v) => v.startsWith('/') || /^https?:\/\//i.test(v), 'URL image invalide'))
    .optional(),
  variants: z.array(variantSchema).optional(),
});

const categorySchema = z.object({
  parent_id: z.coerce.number().int().positive().nullable().optional(),
  name: z.string().min(2, 'Le nom de la catégorie est obligatoire').max(120),
  description: z.string().optional().nullable(),
  image_url: z.string().optional().nullable(),
  is_active: z.coerce.boolean().default(true),
});

const orderCreateSchema = z.object({
  full_name: z.string().trim().min(2, 'Le nom complet est obligatoire').max(150),
  phone: z.string().trim().min(8, 'Numéro de téléphone invalide').max(30),
  wilaya_id: z.coerce.number().int().positive('La wilaya de livraison est obligatoire'),
  delivery_type: z.enum(['home', 'stop_desk']).optional().default('home'),
  commune: z.string().trim().min(2, 'La commune est obligatoire').max(120),
  address: z.string().trim().min(5, 'L\'adresse exacte est obligatoire').max(300),
  order_notes: z.string().trim().max(500).optional().nullable(),
  coupon_code: z.string().trim().max(40).optional().nullable(),
  website: z.string().optional(),
  form_started_at: z.coerce.number().optional(),
  items: z.array(
    z.object({
      product_id: z.coerce.number().int().positive(),
      variant_id: z.coerce.number().int().positive().nullable().optional(),
      quantity: z.coerce.number().int().positive('La quantité doit être supérieure à 0').max(50, 'Quantité maximale par article dépassée (50)'),
    })
  ).min(1, 'Votre panier est vide').max(20, 'Trop d\'articles différents dans une seule commande'),
});

const couponSchema = z.object({
  code: z.string().min(3, 'Le code promo doit comporter au moins 3 caractères').toUpperCase(),
  discount_type: z.enum(['percentage', 'fixed']),
  discount_value: z.coerce.number().positive('La valeur de réduction doit être positive'),
  min_order_amount: z.coerce.number().min(0).default(0),
  max_uses: z.coerce.number().int().positive().nullable().optional(),
  is_active: z.coerce.boolean().default(true),
  expires_at: z.string().optional().nullable(),
});

const inventoryAdjustSchema = z.object({
  product_id: z.coerce.number().int().positive('Produit invalide'),
  movement_type: z.enum(['in', 'out', 'adjustment']),
  quantity: z.coerce.number().int().positive('La quantité doit être un nombre positif'),
  reason: z.string().min(3, 'Le motif du mouvement est requis'),
});

const wilayaUpdateSchema = z.object({
  delivery_fee: z.coerce.number().min(0, 'Le tarif domicile ne peut être négatif'),
  stop_desk_fee: z.coerce.number().min(0, 'Le tarif stop-desk ne peut être négatif').optional(),
  estimated_delivery_days: z.string().min(2, 'Délai de livraison requis'),
  is_active: z.coerce.boolean(),
});

const reviewCreateSchema = z.object({
  order_reference: z.string().trim().min(4, 'Référence de commande invalide').max(40),
  phone: z.string().trim().min(8, 'Numéro de téléphone invalide').max(30),
  reviewer_name: z.string().trim().min(2).max(120).optional(),
  skin_type: z.string().trim().max(60).optional().nullable(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(5, 'Votre avis doit contenir au moins 5 caractères').max(1000),
});

const orderAssignSchema = z.object({
  worker_id: z.coerce.number().int().positive().nullable(),
  notes: z.string().trim().max(255).optional().nullable(),
});

const workerCreateSchema = z.object({
  username: z.string().trim().min(2, "Le nom d'utilisateur doit contenir au moins 2 caractères").max(60),
  email: z.string().trim().email('Adresse email invalide').max(120),
  password: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères'),
  full_name: z.string().trim().min(2, 'Le nom complet doit contenir au moins 2 caractères').max(120),
  role_id: z.coerce.number().int().positive().nullable().optional(),
  role: z.enum(['operator', 'manager', 'supervisor']).default('operator'),
  is_active: z.coerce.boolean().default(true),
  permission_ids: z.array(z.coerce.number().int().positive()).optional().default([]),
});

const workerUpdateSchema = z.object({
  username: z.string().trim().min(2, "Le nom d'utilisateur doit contenir au moins 2 caractères").max(60),
  email: z.string().trim().email('Adresse email invalide').max(120),
  password: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères').optional().or(z.literal('')),
  full_name: z.string().trim().min(2, 'Le nom complet doit contenir au moins 2 caractères').max(120),
  role_id: z.coerce.number().int().positive().nullable().optional(),
  role: z.enum(['operator', 'manager', 'supervisor']).default('operator'),
  is_active: z.coerce.boolean().default(true),
  permission_ids: z.array(z.coerce.number().int().positive()).optional().default([]),
});

module.exports = {
  adminLoginSchema,
  productSchema,
  categorySchema,
  orderCreateSchema,
  couponSchema,
  inventoryAdjustSchema,
  wilayaUpdateSchema,
  workerCreateSchema,
  workerUpdateSchema,
  reviewCreateSchema,
  orderAssignSchema,
};

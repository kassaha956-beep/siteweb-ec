/**
 * Central Role-Based Access Control (RBAC) permission catalog and default role presets.
 */

const PERMISSION_GROUPS = [
  {
    key: 'dashboard',
    label: 'Tableau de bord',
    description: 'Accès à la vue d\'ensemble et aux indicateurs généraux.',
    permissions: [
      { key: 'dashboard.view', label: 'Voir le tableau de bord', description: 'Consulter les KPI et commandes récentes sur la page d\'accueil admin.' },
    ],
  },
  {
    key: 'orders',
    label: 'Commandes',
    description: 'Consultation et traitement des commandes clients.',
    permissions: [
      { key: 'orders.view', label: 'Consulter les commandes', description: 'Voir la liste et le détail des commandes et bons imprimables.' },
      { key: 'orders.manage', label: 'Gérer les commandes', description: 'Confirmer, expédier, livrer, annuler et assigner un coursier.' },
    ],
  },
  {
    key: 'products',
    label: 'Produits',
    description: 'Gestion du catalogue des soins et tarifs.',
    permissions: [
      { key: 'products.view', label: 'Voir les produits (admin)', description: 'Accéder à la liste des produits et fiches techniques.' },
      { key: 'products.manage', label: 'Gérer les produits', description: 'Créer, modifier, désactiver, supprimer et uploader des images.' },
    ],
  },
  {
    key: 'categories',
    label: 'Catégories',
    description: 'Organisation des univers cosmétiques.',
    permissions: [
      { key: 'categories.view', label: 'Voir les catégories', description: 'Consulter les catégories de la boutique.' },
      { key: 'categories.manage', label: 'Gérer les catégories', description: 'Créer, modifier et supprimer des catégories.' },
    ],
  },
  {
    key: 'inventory',
    label: 'Inventaire & Stock',
    description: 'Suivi et ajustements physiques des stocks.',
    permissions: [
      { key: 'inventory.view', label: 'Consulter l\'inventaire', description: 'Voir les niveaux de stock, alertes et journal d\'audit.' },
      { key: 'inventory.manage', label: 'Ajuster les stocks', description: 'Enregistrer des entrées, sorties et corrections manuelles.' },
    ],
  },
  {
    key: 'wilayas',
    label: 'Wilayas & Livraison',
    description: 'Tarifs et délais des 58 wilayas.',
    permissions: [
      { key: 'wilayas.view', label: 'Voir les tarifs wilayas', description: 'Consulter la grille tarifaire des 58 wilayas.' },
      { key: 'wilayas.manage', label: 'Modifier la livraison', description: 'Changer les frais de port, délais et activation par wilaya.' },
    ],
  },
  {
    key: 'coupons',
    label: 'Coupons & Promos',
    description: 'Codes promotionnels et remises.',
    permissions: [
      { key: 'coupons.view', label: 'Voir les coupons', description: 'Consulter les codes promotionnels et leurs utilisations.' },
      { key: 'coupons.manage', label: 'Gérer les coupons', description: 'Créer, modifier, activer ou supprimer des codes promos.' },
    ],
  },
  {
    key: 'statistics',
    label: 'Statistiques & Rapports',
    description: 'Rapports financiers, marges et analyses.',
    permissions: [
      { key: 'statistics.view', label: 'Voir les statistiques', description: 'Accéder au chiffre d\'affaires, marges brutes et ventes par produit.' },
    ],
  },
  {
    key: 'workers',
    label: 'Équipe & Rôles',
    description: 'Administration des travailleurs et des privilèges.',
    permissions: [
      { key: 'workers.manage', label: 'Gérer les travailleurs et rôles', description: 'Créer des comptes travailleurs, définir des rôles et attribuer des privilèges.' },
    ],
  },
];

const ALL_PERMISSION_KEYS = PERMISSION_GROUPS.flatMap((group) =>
  group.permissions.map((perm) => perm.key)
);

const ALL_PERMISSION_SET = new Set(ALL_PERMISSION_KEYS);

const DEFAULT_ROLES = [
  {
    name: 'Gestionnaire Commandes',
    slug: 'order-manager',
    description: 'Suit, confirme et expédie les commandes tout en consultant les wilayas et stocks.',
    permissions: [
      'dashboard.view',
      'orders.view',
      'orders.manage',
      'inventory.view',
      'wilayas.view',
    ],
    is_system: 1,
  },
  {
    name: 'Éditeur Catalogue',
    slug: 'catalog-editor',
    description: 'Gère les fiches produits, catégories, images et codes promotionnels.',
    permissions: [
      'dashboard.view',
      'products.view',
      'products.manage',
      'categories.view',
      'categories.manage',
      'coupons.view',
      'coupons.manage',
    ],
    is_system: 1,
  },
  {
    name: 'Responsable Stock & Logistique',
    slug: 'inventory-logistics',
    description: 'Contrôle l\'inventaire, les réapprovisionnements et les tarifs de livraison.',
    permissions: [
      'dashboard.view',
      'inventory.view',
      'inventory.manage',
      'products.view',
      'orders.view',
      'wilayas.view',
      'wilayas.manage',
    ],
    is_system: 1,
  },
  {
    name: 'Analyste Ventes',
    slug: 'sales-analyst',
    description: 'Accès en lecture aux tableaux de bord, commandes et rapports financiers.',
    permissions: [
      'dashboard.view',
      'orders.view',
      'products.view',
      'inventory.view',
      'statistics.view',
    ],
    is_system: 1,
  },
  {
    name: 'Manager Boutique',
    slug: 'store-manager',
    description: 'Accès opérationnel complet sans gestion des privilèges de l\'équipe.',
    permissions: ALL_PERMISSION_KEYS.filter((k) => k !== 'workers.manage'),
    is_system: 1,
  },
];

function sanitizePermissions(permissions) {
  if (!Array.isArray(permissions)) return [];
  const seen = new Set();
  const valid = [];
  for (const key of permissions) {
    if (typeof key === 'string' && ALL_PERMISSION_SET.has(key) && !seen.has(key)) {
      seen.add(key);
      valid.push(key);
    }
  }
  return valid;
}

function parsePermissionsField(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return sanitizePermissions(raw);
  try {
    const parsed = JSON.parse(raw);
    return sanitizePermissions(parsed);
  } catch {
    return [];
  }
}

module.exports = {
  PERMISSION_GROUPS,
  ALL_PERMISSION_KEYS,
  ALL_PERMISSION_SET,
  DEFAULT_ROLES,
  sanitizePermissions,
  parsePermissionsField,
};

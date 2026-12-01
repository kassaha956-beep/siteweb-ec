export const STORE_WHATSAPP_NUMBER =
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '213542927599';

export function buildWhatsAppUrl(message) {
  const digits = STORE_WHATSAPP_NUMBER.replace(/\D+/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildProductWhatsAppMessage({ productName, variantLabel, price, quantity = 1, productUrl }) {
  const parts = [
    `Bonjour LORA beauty ! Je souhaite commander :`,
    `• Produit : ${productName}${variantLabel ? ` (${variantLabel})` : ''}`,
    `• Quantité : ${quantity}`,
    `• Prix unitaire : ${Number(price).toLocaleString()} DA`,
  ];
  if (productUrl) parts.push(`• Lien : ${productUrl}`);
  parts.push(`Merci de me confirmer la disponibilité et la livraison.`);
  return parts.join('\n');
}

export function buildOrderWhatsAppMessage(order) {
  if (!order) return 'Bonjour LORA beauty, je souhaite suivre ma commande.';
  return [
    `Bonjour LORA beauty ! Je viens de passer la commande #${order.order_reference}.`,
    `• Nom : ${order.full_name}`,
    `• Téléphone : ${order.phone}`,
    `• Livraison : ${order.wilaya} (${order.delivery_type === 'stop_desk' ? 'Stop-Desk' : 'Domicile'})`,
    `• Total : ${Number(order.total_amount).toLocaleString()} DA (COD)`,
    `Merci de confirmer mon expédition.`,
  ].join('\n');
}

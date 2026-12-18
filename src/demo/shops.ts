export const shops = [
  { slug: 'bruma-coffee', name: 'Bruma Coffee' },
  { slug: 'studio-ambar', name: 'Studio Ámbar' },
] as const;

export function demoShop(slug: unknown) {
  return shops.find((shop) => shop.slug === slug);
}

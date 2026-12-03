/* ===== Données d'affichage des offres ===== */
const U = (id, w = 1000) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`
// Photos de décor (page d'accueil, connexion) et photos par défaut quand une offre n'a pas de photo
const IMG = {
  hero: U('1504674900247-0877df9cc836', 2000),
  bread: U('1509440159596-0249088772ff', 1400),
  pizza: U('1565299624946-b28f40a0ae38', 1400),
  grill: U('1555939594-58d7cb561ad1', 1400),
}
const IMG_BY_CATEGORY = { Boulangerie: IMG.bread, Pâtisserie: IMG.bread, Pizzeria: IMG.pizza, 'Plats chauds': IMG.grill }
const offerImage = (o) => o?.img || IMG_BY_CATEGORY[o?.category] || IMG.hero

// Tri par distance : les offres sans distance connue vont à la fin
const byDistance = (a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)

const ALLERGENS = ['gluten', 'lactose', 'œufs', 'fruits à coque', 'arachides', 'poisson', 'soja', 'céleri', 'sésame']
const TAGS = ['vegetarien', 'viande', 'poisson', 'pain', 'pizza', 'plat', 'salade', 'soupe', 'dessert', 'patisserie', 'pates']

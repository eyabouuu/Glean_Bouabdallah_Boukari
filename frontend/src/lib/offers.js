// Aides d'affichage pour les offres venant de l'API
import { IMG } from '../data/mockData'

// Photo par défaut quand le restaurant n'a pas envoyé de photo
const BY_CATEGORY = {
  Boulangerie: IMG.bread,
  Pâtisserie: IMG.bread,
  Pizzeria: IMG.pizza,
  'Plats chauds': IMG.grill,
}

export const offerImage = (o) => o?.img || BY_CATEGORY[o?.category] || IMG.hero

// Tri par distance : les offres sans distance connue vont à la fin
export const byDistance = (a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)

export const ALLERGENS = ['gluten', 'lactose', 'œufs', 'fruits à coque', 'arachides', 'poisson', 'soja', 'céleri', 'sésame']
export const TAGS = ['vegetarien', 'viande', 'poisson', 'pain', 'pizza', 'plat', 'salade', 'soupe', 'dessert', 'patisserie', 'pates']

// Les plats que Glean sait reconnaître, et ce qu'on propose au restaurant pour chacun.
//   id     : identifiant. Pour les plats du dataset, c'est le NOM DU DOSSIER dans ml/dataset/
//            (c'est ce qui relie le classifieur entraîné à ces informations).
//   prompt : description en anglais pour CLIP en zero-shot (il a surtout appris en anglais)
//   fr, title, category, tags, allergens : ce qui est affiché / proposé (le restaurant confirme)
export const DISHES = [
  // ---- Plats tunisiens (aussi appris par notre classifieur entraîné) ----
  { id: 'kouskous', prompt: 'couscous with meat and vegetables', fr: 'couscous', title: 'Couscous', category: 'Plats chauds', tags: ['plat'], allergens: ['gluten'] },
  { id: 'nwaser', prompt: 'nwasser, short steamed vermicelli noodles with meat, chickpeas and peppers', fr: 'nwasser', title: 'Nwasser', category: 'Plats chauds', tags: ['pates', 'plat'], allergens: ['gluten'] },
  { id: 'rechta', prompt: 'rechta, long thin flat noodles with chicken in sauce', fr: 'rechta', title: 'Rechta', category: 'Plats chauds', tags: ['pates', 'plat'], allergens: ['gluten'] },
  { id: 'pates', prompt: 'a plate of pasta in tomato sauce', fr: 'pâtes (makrouna)', title: 'Pâtes en sauce (makrouna)', category: 'Plats chauds', tags: ['pates', 'plat'], allergens: ['gluten'] },
  { id: 'riz', prompt: 'a rice dish', fr: 'riz', title: 'Plat de riz', category: 'Plats chauds', tags: ['plat'], allergens: [] },
  { id: 'mloukhia', prompt: 'mloukhia, a very dark green jute leaf stew with meat', fr: 'mloukhia', title: 'Mloukhia', category: 'Plats chauds', tags: ['viande', 'plat'], allergens: [] },
  { id: 'jelbena', prompt: 'jelbana, a green pea stew with meat and potatoes', fr: 'jelbana', title: 'Jelbana (petits pois)', category: 'Plats chauds', tags: ['viande', 'plat'], allergens: [] },
  { id: 'loubya', prompt: 'loubia, a white bean stew in red tomato sauce', fr: 'loubia', title: 'Loubia (haricots blancs)', category: 'Plats chauds', tags: ['plat'], allergens: [] },
  { id: 'kamouneya', prompt: 'kamounia, a brown cumin meat stew', fr: 'kamounia', title: 'Kamounia', category: 'Plats chauds', tags: ['viande', 'plat'], allergens: [] },
  { id: 'kafteji', prompt: 'kafteji, chopped fried vegetables with egg', fr: 'kafteji', title: 'Kafteji', category: 'Plats chauds', tags: ['plat'], allergens: ['œufs'] },
  { id: 'brik', prompt: 'brik, a fried thin pastry filled with egg and tuna', fr: 'brik', title: 'Briks', category: 'Plats chauds', tags: ['plat'], allergens: ['gluten', 'œufs', 'poisson'] },
  { id: 'salade_mechouia', prompt: 'mechouia, a grilled pepper and tomato salad', fr: 'salade méchouia', title: 'Salade méchouia', category: 'Salades', tags: ['salade', 'vegetarien'], allergens: [] },
  { id: 'bambalouni', prompt: 'bambalouni, a round tunisian doughnut with sugar', fr: 'bambalouni', title: 'Bambalouni (beignets)', category: 'Pâtisserie', tags: ['dessert', 'patisserie'], allergens: ['gluten'] },

  // ---- Autres plats (reconnus seulement par CLIP en zero-shot) ----
  { id: 'chakhchoukha', prompt: 'chakhchoukha, torn flatbread pieces soaked in sauce with meat and chickpeas', fr: 'chakhchoukha', title: 'Chakhchoukha', category: 'Plats chauds', tags: ['plat'], allergens: ['gluten'] },
  { id: 'escalope', prompt: 'breaded chicken escalope', fr: 'escalope panée', title: 'Escalopes panées', category: 'Plats chauds', tags: ['viande', 'plat'], allergens: ['gluten', 'œufs'] },
  { id: 'poulet', prompt: 'grilled or roasted chicken', fr: 'poulet rôti', title: 'Poulet rôti', category: 'Plats chauds', tags: ['viande', 'plat'], allergens: [] },
  { id: 'brochettes', prompt: 'grilled meat skewers', fr: 'brochettes', title: 'Brochettes grillées', category: 'Plats chauds', tags: ['viande', 'plat'], allergens: [] },
  { id: 'sauce', prompt: 'a meat stew in tomato sauce', fr: 'plat en sauce', title: 'Plat en sauce', category: 'Plats chauds', tags: ['viande', 'plat'], allergens: [] },
  { id: 'poisson', prompt: 'grilled fish', fr: 'poisson grillé', title: 'Poisson grillé', category: 'Plats chauds', tags: ['poisson', 'plat'], allergens: ['poisson'] },
  { id: 'pizza', prompt: 'pizza', fr: 'pizza', title: 'Pizzas', category: 'Pizzeria', tags: ['pizza'], allergens: ['gluten', 'lactose'] },
  { id: 'sandwich', prompt: 'a sandwich', fr: 'sandwich', title: 'Sandwichs', category: 'Autre', tags: ['plat'], allergens: ['gluten'] },
  { id: 'burger', prompt: 'a burger', fr: 'burger', title: 'Burgers', category: 'Plats chauds', tags: ['viande'], allergens: ['gluten', 'lactose'] },
  { id: 'frites', prompt: 'french fries', fr: 'frites', title: 'Frites', category: 'Plats chauds', tags: ['plat', 'vegetarien'], allergens: [] },
  { id: 'soupe', prompt: 'a bowl of soup', fr: 'soupe', title: 'Soupe du jour', category: 'Plats chauds', tags: ['soupe'], allergens: [] },
  { id: 'chorba', prompt: 'chorba frik, a tomato soup with cracked wheat', fr: 'chorba', title: 'Chorba', category: 'Plats chauds', tags: ['soupe'], allergens: ['gluten'] },
  { id: 'lablabi', prompt: 'lablabi, a chickpea soup with bread', fr: 'lablabi', title: 'Lablabi', category: 'Plats chauds', tags: ['soupe', 'vegetarien'], allergens: ['gluten'] },
  { id: 'ojja', prompt: 'shakshuka eggs in tomato sauce', fr: 'ojja', title: 'Ojja', category: 'Plats chauds', tags: ['plat'], allergens: ['œufs'] },
  { id: 'tajine', prompt: 'a baked egg and cheese dish', fr: 'tajine tunisien', title: 'Tajine', category: 'Plats chauds', tags: ['plat'], allergens: ['œufs', 'lactose'] },
  { id: 'salade', prompt: 'a green salad', fr: 'salade', title: 'Salade composée', category: 'Salades', tags: ['salade', 'vegetarien'], allergens: [] },
  { id: 'legumes', prompt: 'grilled vegetables', fr: 'légumes', title: 'Légumes', category: 'Salades', tags: ['salade', 'vegetarien'], allergens: [] },
  { id: 'pain', prompt: 'fresh bread and baguettes', fr: 'pain', title: 'Pain frais et baguettes', category: 'Boulangerie', tags: ['pain', 'vegetarien'], allergens: ['gluten'] },
  { id: 'tabouna', prompt: 'round flatbread', fr: 'pain tabouna', title: 'Pain tabouna', category: 'Boulangerie', tags: ['pain', 'vegetarien'], allergens: ['gluten'] },
  { id: 'viennoiseries', prompt: 'croissants and pastries', fr: 'viennoiseries', title: 'Viennoiseries', category: 'Pâtisserie', tags: ['dessert', 'patisserie'], allergens: ['gluten', 'lactose', 'œufs'] },
  { id: 'gateau', prompt: 'a cake', fr: 'gâteau', title: 'Gâteaux', category: 'Pâtisserie', tags: ['dessert', 'patisserie'], allergens: ['gluten', 'lactose', 'œufs'] },
  { id: 'patisseries_tn', prompt: 'tunisian sweets and baklava', fr: 'pâtisseries tunisiennes', title: 'Pâtisseries tunisiennes', category: 'Pâtisserie', tags: ['dessert', 'patisserie'], allergens: ['gluten', 'fruits à coque'] },
  { id: 'makroudh', prompt: 'makroud, semolina pastries with dates', fr: 'makroudh', title: 'Makroudh', category: 'Pâtisserie', tags: ['dessert', 'patisserie'], allergens: ['gluten'] },
  { id: 'biscuits', prompt: 'cookies and biscuits', fr: 'biscuits', title: 'Biscuits', category: 'Pâtisserie', tags: ['dessert'], allergens: ['gluten', 'lactose', 'œufs'] },
  { id: 'dessert_lacte', prompt: 'yogurt or a dairy dessert', fr: 'dessert lacté', title: 'Desserts lactés', category: 'Pâtisserie', tags: ['dessert'], allergens: ['lactose'] },
  { id: 'fruits', prompt: 'fresh fruits', fr: 'fruits', title: 'Fruits frais', category: 'Autre', tags: ['dessert', 'vegetarien'], allergens: [] },
]

// "Pas de la nourriture" : sans ces choix, CLIP choisirait forcément un plat, même pour une voiture
export const NOT_FOOD = [
  { id: 'document', prompt: 'a document or a sheet of paper', fr: 'document' },
  { id: 'texte', prompt: 'a screenshot of text', fr: "capture d'écran" },
  { id: 'personne', prompt: 'a person', fr: 'personne' },
  { id: 'animal', prompt: 'an animal', fr: 'animal' },
  { id: 'voiture', prompt: 'a car', fr: 'voiture' },
  { id: 'batiment', prompt: 'a building', fr: 'bâtiment' },
  { id: 'meuble', prompt: 'furniture in a room', fr: 'meuble' },
  { id: 'paysage', prompt: 'a landscape', fr: 'paysage' },
  { id: 'assiette_vide', prompt: 'an empty plate', fr: 'assiette vide' },
  { id: 'fond_uni', prompt: 'a blank colored background', fr: 'fond uni' },
]

export const dishById = new Map(DISHES.map((d) => [d.id, d]))

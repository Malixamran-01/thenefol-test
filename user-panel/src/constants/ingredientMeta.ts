import { additionalIngredientMeta } from '../data/additionalIngredients'

/**
 * Short card data for every ingredient page (keyed by ingredient id in pages/Ingredients.tsx).
 * Kept apart from the long ingredient articles so the product page can show benefits and link
 * to an ingredient without loading every article.
 */
export interface IngredientMeta {
  sci: string; tag: string; origin: string
  snippet: string; benefits: string[]
  bars: [string, number][]; stats: [string, string][]
}

export const INGREDIENT_META: Record<string, IngredientMeta> = {
  'blue-tea': {
    sci: 'Clitoria ternatea', tag: 'antioxidant', origin: 'India / Southeast Asia',
    snippet: 'Vibrant blue flower rich in anthocyanins — protects against oxidative stress, revives dull skin, and supports collagen integrity.',
    benefits: ['Antioxidant', 'Anti-inflammatory', 'Collagen support', 'Brightening'],
    bars: [['Antioxidant', 90], ['Brightening', 75], ['Soothing', 80], ['Anti-aging', 70]],
    stats: [['3000+', 'Years of use'], ['Rich in', 'Anthocyanins'], ['5', 'Active compounds']],
  },
  'charcoal': {
    sci: 'Activated carbon', tag: 'cleansing', origin: 'Coconut shell / Bamboo',
    snippet: "Nature's most powerful pore magnet — draws out toxins, excess oil, and bacteria from deep within.",
    benefits: ['Deep cleanse', 'Oil control', 'Pore purifying', 'Antibacterial'],
    bars: [['Oil control', 95], ['Pore cleanse', 92], ['Antibacterial', 80], ['Exfoliation', 60]],
    stats: [['200\u00d7', 'Oil absorption'], ['99%', 'Purification'], ['Sub-micron', 'Particle size']],
  },
  'yuja': {
    sci: 'Citrus junos', tag: 'brightening', origin: 'Korea / Japan / China',
    snippet: "East Asia's citrus treasure — 3\u00d7 more vitamin C than lemons, inhibiting melanin for a radiant, even tone.",
    benefits: ['Vitamin C', 'Brightening', 'Collagen boost', 'Antioxidant'],
    bars: [['Vitamin C', 95], ['Brightening', 90], ['Collagen boost', 85], ['Antioxidant', 88]],
    stats: [['150\u2013200mg', 'Vit C / 100g'], ['3\u00d7', 'More than lemon'], ['AHA', 'Exfoliation']],
  },
  'papaya': {
    sci: 'Carica papaya', tag: 'exfoliating', origin: 'Mexico / South America',
    snippet: 'Papain enzyme gently dissolves dead skin protein \u2014 revealing smoother, brighter skin without abrasion.',
    benefits: ['Enzyme exfoliation', 'Brightening', 'Anti-aging', 'Acne control'],
    bars: [['Exfoliation', 92], ['Brightening', 82], ['Anti-aging', 75], ['Hydration', 60]],
    stats: [['Papain', 'Key enzyme'], ['60\u201380mg', 'Vit C / 100g'], ['AHA', '+ enzyme combo']],
  },
  'shea-butter': {
    sci: 'Vitellaria paradoxa', tag: 'moisturizing', origin: 'West Africa',
    snippet: "West Africa's ancient skin balm \u2014 shea's unique unsaponifiables penetrate deep and fortify the barrier.",
    benefits: ['Deep moisture', 'Barrier repair', 'Anti-inflammatory', 'Healing'],
    bars: [['Moisture', 95], ['Barrier repair', 90], ['Anti-inflammatory', 80], ['Wound healing', 75]],
    stats: [['5\u201317%', 'Unsaponifiable'], ['200yr', 'Tree lifespan'], ['SPF 3\u20136', 'Natural UV']],
  },
  'coconut-oil': {
    sci: 'Cocos nucifera', tag: 'moisturizing', origin: 'Tropical Asia / Pacific',
    snippet: 'Lauric acid \u2014 comprising 50% of the oil \u2014 delivers proven antimicrobial action against acne-causing bacteria.',
    benefits: ['Antimicrobial', 'Moisturizing', 'Barrier support', 'Anti-aging'],
    bars: [['Antimicrobial', 88], ['Moisture', 90], ['Barrier', 82], ['Antioxidant', 65]],
    stats: [['50%', 'Lauric acid'], ['4000yr', 'Cultivation'], ['SPF 4\u20136', 'Natural UV']],
  },
  'aha-bha': {
    sci: 'Alpha & Beta Hydroxy Acids', tag: 'exfoliating', origin: 'Sugar cane / Willow bark',
    snippet: 'AHAs resurface the skin surface; BHA penetrates pores \u2014 the most researched chemical exfoliant duo.',
    benefits: ['Exfoliation', 'Anti-aging', 'Acne control', 'Brightening'],
    bars: [['Exfoliation', 95], ['Pore cleanse', 90], ['Anti-aging', 85], ['Brightening', 80]],
    stats: [['30\u201370%', 'Clinic concentrations'], ['5%', 'OTC standard'], ['Dual action', 'Surface + pore']],
  },
  'amla': {
    sci: 'Phyllanthus emblica', tag: 'antioxidant', origin: 'India / South Asia',
    snippet: "The immortality fruit of Ayurveda \u2014 20\u00d7 the vitamin C of oranges, with tannin-stabilised potency.",
    benefits: ['Vitamin C', 'Antioxidant', 'Hair strength', 'Brightening'],
    bars: [['Vitamin C', 98], ['Antioxidant', 95], ['Hair health', 88], ['Brightening', 82]],
    stats: [['600\u2013800mg', 'Vit C / 100g'], ['20\u00d7', 'More than orange'], ['3000yr', 'Ayurvedic use']],
  },
  'argan-oils': {
    sci: 'Argania spinosa', tag: 'hydrating', origin: 'Morocco',
    snippet: 'Liquid gold of Morocco \u2014 3\u00d7 more vitamin E than olive oil with unique spinasterol sterols.',
    benefits: ['Hydrating', 'Anti-aging', 'Barrier repair', 'Antioxidant'],
    bars: [['Vitamin E', 95], ['Hydration', 92], ['Anti-aging', 85], ['Hair shine', 90]],
    stats: [['600\u2013900mg', 'Vit E / kg'], ['3\u00d7', 'More than olive'], ['UNESCO', 'Protected']],
  },
  'biotin': {
    sci: 'Vitamin B7 / H', tag: 'strengthening', origin: 'Egg yolk / Almonds',
    snippet: 'The beauty vitamin \u2014 cofactor for keratin synthesis that keeps hair, nails, and skin structurally strong.',
    benefits: ['Hair growth', 'Nail strength', 'Skin barrier', 'Metabolic'],
    bars: [['Hair strength', 90], ['Nail quality', 92], ['Skin barrier', 75], ['Cell growth', 80]],
    stats: [['30mcg', 'Daily requirement'], ['91%', 'Nail improvement'], ['Keratin', 'Synthesis']],
  },
  'blueberry': {
    sci: 'Vaccinium corymbosum', tag: 'antioxidant', origin: 'North America',
    snippet: 'One of the most antioxidant-dense fruits \u2014 15+ anthocyanin types shield collagen from UV damage.',
    benefits: ['Antioxidant', 'Anti-aging', 'Brightening', 'Anti-inflammatory'],
    bars: [['Antioxidant', 92], ['Anti-aging', 85], ['Brightening', 75], ['Soothing', 70]],
    stats: [['15+', 'Anthocyanin types'], ['ORAC', '9000 \u03bcmol/100g'], ['Native', '50,000yr use']],
  },
  'brahmi': {
    sci: 'Bacopa monnieri', tag: 'soothing', origin: 'India / Southeast Asia',
    snippet: 'The brain herb of Ayurveda \u2014 bacoside compounds protect skin cells and reduce stress-driven inflammation.',
    benefits: ['Adaptogenic', 'Anti-inflammatory', 'Antioxidant', 'Stress relief'],
    bars: [['Anti-inflammatory', 88], ['Antioxidant', 82], ['Stress relief', 90], ['Skin healing', 75]],
    stats: [['Bacosides', 'Primary actives'], ['3000yr', 'Ayurvedic use'], ['Medhya', 'Brain tonic']],
  },
  'flaxseed': {
    sci: 'Linum usitatissimum', tag: 'hydrating', origin: 'Central Asia / Mediterranean',
    snippet: 'Rich in omega-3 ALA and lignans \u2014 flaxseed deeply nourishes skin and supports the barrier from within.',
    benefits: ['Omega-3', 'Hydrating', 'Anti-aging', 'Antioxidant'],
    bars: [['Hydration', 88], ['Omega-3 content', 85], ['Anti-aging', 78], ['Antioxidant', 72]],
    stats: [['23%', 'ALA omega-3'], ['800+', 'Lignan types'], ['6000yr', 'Cultivation']],
  },
  'green-tea': {
    sci: 'Camellia sinensis', tag: 'antioxidant', origin: 'China / Japan',
    snippet: "EGCG \u2014 green tea's crown polyphenol \u2014 is 50\u00d7 more potent than vitamin E against free radicals.",
    benefits: ['EGCG antioxidant', 'Anti-aging', 'UV protection', 'Acne control'],
    bars: [['Antioxidant EGCG', 96], ['Anti-aging', 90], ['UV defence', 82], ['Antibacterial', 78]],
    stats: [['30\u201340%', 'Polyphenol content'], ['5000yr', 'History'], ['50\u00d7', 'Stronger than Vit E']],
  },
  'juniper-berry': {
    sci: 'Juniperus communis', tag: 'cleansing', origin: 'Europe / North America',
    snippet: 'Natural antiseptic and detoxifier \u2014 juniper clears pores, controls sebum, and purifies congested skin.',
    benefits: ['Antiseptic', 'Detoxifying', 'Pore cleansing', 'Toning'],
    bars: [['Cleansing', 85], ['Antibacterial', 80], ['Toning', 75], ['Antioxidant', 70]],
    stats: [['Terpinen-4-ol', 'Key active'], ['150+', 'Active compounds'], ['Traditional', 'Detox herb']],
  },
  'kakadu-plum': {
    sci: 'Terminalia ferdinandiana', tag: 'brightening', origin: 'Northern Australia',
    snippet: "World record holder \u2014 5300mg vitamin C per 100g, the highest in any known fruit on earth.",
    benefits: ["World's highest Vit C", 'Brightening', 'Antioxidant', 'Anti-aging'],
    bars: [['Vitamin C', 100], ['Brightening', 95], ['Antioxidant', 92], ['Anti-aging', 88]],
    stats: [['5300mg', 'Vit C / 100g'], ['100\u00d7', 'More than orange'], ['50,000yr', 'Indigenous use']],
  },
  'kale-leaf': {
    sci: 'Brassica oleracea var. sabellica', tag: 'antioxidant', origin: 'Europe / Mediterranean',
    snippet: "A superfood powerhouse \u2014 kale's dense vitamin C, K, and sulforaphane content protects and brightens skin.",
    benefits: ['Vitamin C & K', 'Antioxidant', 'Brightening', 'Anti-inflammatory'],
    bars: [['Antioxidant', 88], ['Brightening', 82], ['Anti-inflammatory', 78], ['Nutrition density', 95]],
    stats: [['134mg', 'Vit C / 100g'], ['817mcg', 'Vit K / 100g'], ['Sulforaphane', 'Key active']],
  },
  'kaolin-clay': {
    sci: 'Al\u2082Si\u2082O\u2085(OH)\u2084', tag: 'cleansing', origin: 'China / USA / Brazil',
    snippet: 'The gentlest of all clays \u2014 neutral pH, non-drying, and safe for daily use on even sensitive skin.',
    benefits: ['Gentle cleanse', 'Oil absorption', 'Pore minimising', 'Soothing'],
    bars: [['Gentleness', 98], ['Oil control', 75], ['Pore cleanse', 80], ['Soothing', 85]],
    stats: [['pH 6\u20137', 'Skin-neutral'], ['2000yr', 'Chinese use'], ['Finest', 'Clay particle']],
  },
  'mustard': {
    sci: 'Brassica nigra / juncea', tag: 'strengthening', origin: 'South Asia / Mediterranean',
    snippet: 'Rich in glucosinolates and selenium \u2014 mustard stimulates scalp circulation and fortifies hair roots.',
    benefits: ['Hair stimulation', 'Scalp health', 'Circulation boost', 'Antifungal'],
    bars: [['Scalp stimulation', 85], ['Hair strength', 80], ['Antifungal', 78], ['Circulation', 82]],
    stats: [['Selenium', 'Key mineral'], ['Glucosinolates', 'Primary actives'], ['3000yr', 'Medicinal use']],
  },
  'olive-squalane': {
    sci: 'Squalane (Olea europaea)', tag: 'moisturizing', origin: 'Mediterranean',
    snippet: "Identical to skin's own lipids \u2014 squalane absorbs instantly, seals moisture, and never clogs pores.",
    benefits: ['Non-comedogenic', 'Moisture sealing', 'Anti-aging', 'Barrier support'],
    bars: [['Absorption', 98], ['Moisture sealing', 92], ['Anti-aging', 85], ['Gentleness', 99]],
    stats: [['0', 'Comedogenic rating'], ['Identical', 'To skin lipids'], ['Stable', 'Oxidation resistant']],
  },
  'palmetto': {
    sci: 'Serenoa repens', tag: 'strengthening', origin: 'Southeastern USA',
    snippet: 'Saw palmetto inhibits DHT \u2014 the hormone responsible for hair thinning and pattern hair loss.',
    benefits: ['DHT inhibition', 'Hair retention', 'Scalp health', 'Anti-androgenic'],
    bars: [['DHT inhibition', 88], ['Hair retention', 85], ['Scalp health', 80], ['Anti-inflammatory', 72]],
    stats: [['Beta-sitosterol', 'Key active'], ['DHT', 'Inhibition target'], ['50yr', 'Clinical history']],
  },
  'quinoa': {
    sci: 'Chenopodium quinoa', tag: 'moisturizing', origin: 'Andes / South America',
    snippet: 'Complete protein with all 9 essential amino acids \u2014 quinoa forms a moisture-locking film on skin.',
    benefits: ['Complete protein', 'Moisture film', 'Strengthening', 'Brightening'],
    bars: [['Protein content', 90], ['Moisture retention', 85], ['Strengthening', 82], ['Brightening', 70]],
    stats: [['9', 'Essential amino acids'], ['Complete', 'Protein profile'], ['7000yr', 'Andean staple']],
  },
  'rice-powder': {
    sci: 'Oryza sativa', tag: 'brightening', origin: 'East / Southeast Asia',
    snippet: "Ferulic acid and kojic acid from rice powder inhibit melanin \u2014 East Asia's age-old brightening secret.",
    benefits: ['Brightening', 'Oil control', 'Gentle exfoliation', 'Skin softening'],
    bars: [['Brightening', 88], ['Oil control', 85], ['Exfoliation', 75], ['Skin texture', 90]],
    stats: [['Ferulic acid', 'Key antioxidant'], ['Kojic acid', 'Melanin inhibitor'], ['6000yr', 'Skincare history']],
  },
  'saffron': {
    sci: 'Crocus sativus', tag: 'brightening', origin: 'Iran / India / Spain',
    snippet: "The world's most precious spice \u2014 crocin and crocetin carotenoids rank among nature's most potent antioxidants.",
    benefits: ['Antioxidant', 'Brightening', 'Anti-aging', 'Mood support'],
    bars: [['Antioxidant', 94], ['Brightening', 88], ['Anti-aging', 82], ['Anti-inflammatory', 78]],
    stats: [['75,000', 'Flowers per pound'], ['Crocin', 'Primary active'], ['3500yr', 'Cultivation']],
  },
  'sesame': {
    sci: 'Sesamum indicum', tag: 'moisturizing', origin: 'Africa / India',
    snippet: 'Ancient beauty oil rich in sesamol and sesamin \u2014 sesame nourishes deeply and offers natural SPF protection.',
    benefits: ['Deep nourishment', 'Natural SPF', 'Antioxidant', 'Anti-inflammatory'],
    bars: [['Nourishment', 87], ['Antioxidant', 82], ['Natural SPF', 70], ['Anti-inflammatory', 78]],
    stats: [['SPF 4\u20136', 'Natural UV filter'], ['Sesamol', 'Unique antioxidant'], ['5500yr', 'Cultivation']],
  },
  'tapioca-starch': {
    sci: 'Manihot esculenta', tag: 'soothing', origin: 'South America',
    snippet: 'Ultra-fine starch that creates a silky skin feel \u2014 tapioca absorbs excess moisture and calms irritation.',
    benefits: ['Skin smoothing', 'Oil absorption', 'Soothing', 'Texture enhancer'],
    bars: [['Skin feel', 95], ['Oil absorption', 80], ['Soothing', 78], ['Gentleness', 98]],
    stats: [['Sub-micron', 'Particle size'], ['Natural', 'Origin'], ['Zero', 'Irritation potential']],
  },
  'tea-tree': {
    sci: 'Melaleuca alternifolia', tag: 'cleansing', origin: 'Australia (NSW)',
    snippet: 'Terpinen-4-ol disrupts microbial membranes \u2014 as effective as benzoyl peroxide with fewer side effects.',
    benefits: ['Antimicrobial', 'Acne treatment', 'Anti-inflammatory', 'Wound healing'],
    bars: [['Antimicrobial', 97], ['Acne control', 94], ['Anti-inflammatory', 85], ['Wound healing', 80]],
    stats: [['30\u201340%', 'Terpinen-4-ol'], ['1990', 'First clinical trial'], ['Indigenous', '60,000yr use']],
  },
  'vitamin-c-b5': {
    sci: 'Ascorbic acid + D-Panthenol', tag: 'brightening', origin: 'Citrus + Pantothenic acid',
    snippet: 'The gold standard duo \u2014 vitamin C stimulates collagen while B5 seals moisture and accelerates repair.',
    benefits: ['Collagen synthesis', 'Brightening', 'Barrier repair', 'Hydration'],
    bars: [['Vit C antioxidant', 95], ['Brightening', 92], ['B5 barrier', 90], ['Hydration', 85]],
    stats: [['Synergistic', 'Duo effect'], ['10\u201320%', 'Optimal C range'], ['1\u20135%', 'Panthenol range']],
  },
  'white-tea': {
    sci: 'Camellia sinensis (buds)', tag: 'antioxidant', origin: 'Fujian Province, China',
    snippet: 'The least processed tea \u2014 white tea retains the highest natural polyphenol content for powerful antioxidant action.',
    benefits: ['Antioxidant', 'Anti-aging', 'Soothing', 'Collagen protection'],
    bars: [['Antioxidant', 94], ['Anti-aging', 88], ['Soothing', 82], ['Collagen protection', 85]],
    stats: [['Minimally', 'Processed'], ['Highest', 'Polyphenol density'], ['Song Dynasty', 'Origins']],
  },
  'yellow-dragon': {
    sci: 'Selenicereus megalanthus', tag: 'antioxidant', origin: 'Central / South America',
    snippet: 'Exotic cactus fruit packed with betalain pigments \u2014 brightens skin and combats oxidative stress.',
    benefits: ['Antioxidant', 'Brightening', 'Hydrating', 'Anti-inflammatory'],
    bars: [['Antioxidant', 88], ['Brightening', 82], ['Hydration', 90], ['Anti-inflammatory', 78]],
    stats: [['Betalains', 'Unique pigments'], ['Vit C', 'High content'], ['Tropical', 'Superfruit']],
  },
  ...additionalIngredientMeta,
}

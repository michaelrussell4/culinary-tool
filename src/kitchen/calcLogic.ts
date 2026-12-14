// 1. Sourdough Calculator
export interface SourdoughParams {
  loaves: number;
  doughWeightPerLoafG: number;
  hydrationPct: number;
  inoculationPct: number; // starter % relative to total flour
  starterHydrationPct: number; // typically 100%
  saltPct: number;
  ambientTempF: number;
  coldProofHours: number;
  targetBakeIso: string; // e.g. "2026-12-15T08:00"
}

export interface TimelineStep {
  label: string;
  timeStr: string;
  durationLabel: string;
  notes: string;
}

export interface SourdoughResult {
  totalDoughWeightG: number;
  totalFlourG: number;
  waterAddedG: number;
  starterG: number;
  saltG: number;
  effectiveHydrationPct: number;
  bulkHours: number;
  timeline: TimelineStep[];
}

export function calculateSourdough(p: SourdoughParams): SourdoughResult {
  const totalDoughWeightG = Math.max(100, p.loaves * p.doughWeightPerLoafG);
  const hyd = p.hydrationPct / 100;
  const inoc = p.inoculationPct / 100;
  const saltRatio = p.saltPct / 100;
  const starterHyd = p.starterHydrationPct / 100;

  // Total dough = totalFlour * (1 + hyd + saltRatio)
  // Wait: if starter is counted as part of total flour + water or added on top?
  // Standard baker's math: totalFlour = recipe flour + starter flour; totalWater = recipe water + starter water.
  // So totalDoughWeight = totalFlour * (1 + hyd + saltRatio), where hyd is EFFECTIVE total hydration, OR
  // we compute added flour/water so total effective hydration equals p.hydrationPct!
  const totalFlourG = totalDoughWeightG / (1 + hyd + saltRatio);
  const totalWaterG = totalFlourG * hyd;
  const saltG = totalFlourG * saltRatio;

  // Starter weight = inoc * recipeFlour, or inoc * totalFlour. Using inoc * totalFlour is clean & intuitive:
  const starterG = totalFlourG * inoc;
  const starterFlourG = starterG / (1 + starterHyd);
  const starterWaterG = starterG - starterFlourG;

  // If starter water > totalWaterG (extreme edge case), clamp at 0
  const flourToMixG = Math.max(0, totalFlourG - starterFlourG);
  const waterAddedG = Math.max(0, totalWaterG - starterWaterG);
  const actualTotalFlour = flourToMixG + starterFlourG;
  const actualTotalWater = waterAddedG + starterWaterG;
  const effectiveHydrationPct = actualTotalFlour > 0 ? (actualTotalWater / actualTotalFlour) * 100 : p.hydrationPct;

  // Ambient temp heuristic for bulk fermentation (base 4.5h at 75F, scales ~18% per 5F)
  const tempDiff = 75 - p.ambientTempF;
  const bulkHours = Math.max(2.5, Math.min(9.5, Math.round((4.5 * Math.pow(1.036, tempDiff)) * 2) / 2));

  const timeline: TimelineStep[] = [];
  const targetDate = p.targetBakeIso ? new Date(p.targetBakeIso) : new Date();
  if (!Number.isNaN(targetDate.getTime())) {
    const fmt = (d: Date) =>
      d.toLocaleString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });

    const coldProofMs = Math.max(0, p.coldProofHours) * 3600_000;
    const preShapeMs = 30 * 60_000;
    const bulkMs = bulkHours * 3600_000;
    const autolyseMs = 45 * 60_000;
    const levainBuildMs = 5 * 3600_000;

    const bakeAt = targetDate;
    const preheatAt = new Date(bakeAt.getTime() - 45 * 60_000);
    const coldProofStart = new Date(bakeAt.getTime() - coldProofMs);
    const shapeStart = new Date(coldProofStart.getTime() - preShapeMs);
    const mixStart = new Date(shapeStart.getTime() - bulkMs);
    const autolyseStart = new Date(mixStart.getTime() - autolyseMs);
    const levainStart = new Date(mixStart.getTime() - levainBuildMs);

    timeline.push(
      {
        label: '1. Build Levain / Feed Starter',
        timeStr: fmt(levainStart),
        durationLabel: '~5 hrs',
        notes: `Build ${Math.round(starterG)}g active levain (1:2:2 ratio peaks in ~4–6 hrs).`
      },
      {
        label: '2. Autolyse Flour & Water',
        timeStr: fmt(autolyseStart),
        durationLabel: '45 min',
        notes: `Mix ${Math.round(flourToMixG)}g flour with ${Math.round(waterAddedG)}g water.`
      },
      {
        label: '3. Mix Starter & Salt + Bulk Ferment',
        timeStr: fmt(mixStart),
        durationLabel: `${bulkHours} hrs @ ${p.ambientTempF}°F`,
        notes: `Incorporate ${Math.round(starterG)}g starter & ${saltG.toFixed(1)}g salt; 3–4 coil folds in first 2 hrs.`
      },
      {
        label: '4. Preshape, Bench Rest & Final Shape',
        timeStr: fmt(shapeStart),
        durationLabel: '30 min',
        notes: `Divide into ${p.loaves} loaf/loaves, bench rest 20m, shape into bannetons.`
      },
      {
        label: '5. Cold Retard (Fridge 38°F)',
        timeStr: fmt(coldProofStart),
        durationLabel: `${p.coldProofHours} hrs`,
        notes: 'Cover bannetons and refrigerate for flavor & easier scoring.'
      },
      {
        label: '6. Preheat Dutch Oven',
        timeStr: fmt(preheatAt),
        durationLabel: '45 min',
        notes: 'Preheat oven and cast-iron Dutch oven to 475°F (245°C).'
      },
      {
        label: '7. Score & Bake!',
        timeStr: fmt(bakeAt),
        durationLabel: '~42 min',
        notes: 'Bake 20m covered at 475°F, then 20–24m uncovered at 440°F until deep mahogany.'
      }
    );
  }

  return {
    totalDoughWeightG: Math.round(flourToMixG + starterG + waterAddedG + saltG),
    totalFlourG: Math.round(totalFlourG),
    waterAddedG: Math.round(waterAddedG),
    starterG: Math.round(starterG),
    saltG: Number(saltG.toFixed(1)),
    effectiveHydrationPct: Number(effectiveHydrationPct.toFixed(1)),
    bulkHours,
    timeline
  };
}

// 2. Smoker / Roast Estimator
export type MeatCut = 'brisket' | 'pork-butt' | 'ribs' | 'poultry';

export interface SmokerParams {
  cut: MeatCut;
  weightLbs: number;
  pitTempF: number;
  serveTimeIso?: string;
}

export interface SmokerEstimate {
  cutLabel: string;
  minHours: number;
  maxHours: number;
  wrapTempF: string;
  targetInternalF: string;
  restWindow: string;
  recommendedStartStr: string | null;
  tips: string;
}

export function estimateSmokerCook(p: SmokerParams): SmokerEstimate {
  const tempFactor = 250 / Math.max(200, Math.min(375, p.pitTempF));
  let minHours = 1;
  let maxHours = 2;
  let cutLabel = '';
  let wrapTempF = '';
  let targetInternalF = '';
  let restWindow = '';
  let restHoursAvg = 1;
  let tips = '';

  switch (p.cut) {
    case 'brisket':
      cutLabel = 'Whole Packer Brisket';
      minHours = Math.max(4, p.weightLbs * 1.05 * tempFactor);
      maxHours = Math.max(5.5, p.weightLbs * 1.35 * tempFactor);
      wrapTempF = '165–175°F (peach butcher paper or foil boat)';
      targetInternalF = '200–205°F (probe tender)';
      restWindow = '2 to 4 hours in a warm cooler or 150°F oven';
      restHoursAvg = 2.5;
      tips = 'Pull by probe tenderness in the thickest part of the flat, not temperature alone.';
      break;
    case 'pork-butt':
      cutLabel = 'Bone-In Pork Butt / Shoulder';
      minHours = Math.max(4, p.weightLbs * 1.15 * tempFactor);
      maxHours = Math.max(5.5, p.weightLbs * 1.5 * tempFactor);
      wrapTempF = '165°F (foil pan or heavy foil optional for bark)';
      targetInternalF = '198–205°F (bone pulls clean)';
      restWindow = '1 to 2 hours wrapped in a dry cooler';
      restHoursAvg = 1.5;
      tips = 'Pork butt is very forgiving; score fat cap lightly and shred once internal drops below 170°F.';
      break;
    case 'ribs':
      cutLabel = 'Pork Ribs (Baby Back / Spare)';
      // Weight has smaller impact than thickness for ribs
      minHours = Math.max(3.25, 4.25 * tempFactor + (p.weightLbs - 3) * 0.25);
      maxHours = Math.max(4.5, 5.75 * tempFactor + (p.weightLbs - 3) * 0.35);
      wrapTempF = '160–165°F (after ~3 hrs bark set)';
      targetInternalF = '195–203°F (passes the bend test)';
      restWindow = '20 to 30 minutes tented loosely';
      restHoursAvg = 0.5;
      tips = 'Use the bend test: lift racks from one end with tongs—meat should crack slightly without snapping.';
      break;
    case 'poultry':
      cutLabel = 'Whole Chicken / Turkey (Spatchcocked)';
      minHours = Math.max(1.25, p.weightLbs * 0.36 * (300 / Math.max(225, p.pitTempF)));
      maxHours = Math.max(1.75, p.weightLbs * 0.48 * (300 / Math.max(225, p.pitTempF)));
      wrapTempF = 'Do not wrap (keeps skin crisp; run 300–325°F if possible)';
      targetInternalF = '160–165°F breast / 175°F thigh';
      restWindow = '20 to 30 minutes uncovered on a rack';
      restHoursAvg = 0.4;
      tips = 'Poultry skin turns rubbery below 275°F; finish hot or dry-brine uncovered overnight.';
      break;
  }

  minHours = Math.round(minHours * 4) / 4;
  maxHours = Math.round(maxHours * 4) / 4;

  let recommendedStartStr: string | null = null;
  if (p.serveTimeIso) {
    const serveDate = new Date(p.serveTimeIso);
    if (!Number.isNaN(serveDate.getTime())) {
      const totalLeadHours = maxHours + restHoursAvg;
      const start = new Date(serveDate.getTime() - totalLeadHours * 3600_000);
      recommendedStartStr = start.toLocaleString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });
    }
  }

  return {
    cutLabel,
    minHours,
    maxHours,
    wrapTempF,
    targetInternalF,
    restWindow,
    recommendedStartStr,
    tips
  };
}

// 3. Density-Aware Recipe Scaler
export interface IngredientDensity {
  id: string;
  name: string;
  gPerCup: number;
  category: string;
}

export const INGREDIENT_DENSITIES: IngredientDensity[] = [
  { id: 'ap-flour', name: 'All-Purpose Flour (scooped/spooned)', gPerCup: 125, category: 'Flours' },
  { id: 'bread-flour', name: 'Bread Flour', gPerCup: 130, category: 'Flours' },
  { id: 'whole-wheat', name: 'Whole Wheat Flour', gPerCup: 130, category: 'Flours' },
  { id: 'cake-flour', name: 'Cake Flour', gPerCup: 115, category: 'Flours' },
  { id: 'almond-flour', name: 'Almond Flour', gPerCup: 96, category: 'Flours' },
  { id: 'cornstarch', name: 'Cornstarch', gPerCup: 128, category: 'Flours' },
  { id: 'cocoa-powder', name: 'Unsweetened Cocoa Powder', gPerCup: 85, category: 'Baking' },
  { id: 'granulated-sugar', name: 'Granulated White Sugar', gPerCup: 200, category: 'Sugars' },
  { id: 'brown-sugar', name: 'Brown Sugar (packed)', gPerCup: 213, category: 'Sugars' },
  { id: 'powdered-sugar', name: 'Powdered / Confectioners Sugar', gPerCup: 120, category: 'Sugars' },
  { id: 'honey', name: 'Honey / Maple Syrup', gPerCup: 340, category: 'Sugars' },
  { id: 'molasses', name: 'Molasses', gPerCup: 335, category: 'Sugars' },
  { id: 'butter', name: 'Butter (solid or melted)', gPerCup: 227, category: 'Fats & Dairy' },
  { id: 'olive-oil', name: 'Olive Oil / Neutral Oil', gPerCup: 216, category: 'Fats & Dairy' },
  { id: 'water', name: 'Water', gPerCup: 237, category: 'Liquids' },
  { id: 'whole-milk', name: 'Whole Milk / Buttermilk', gPerCup: 244, category: 'Fats & Dairy' },
  { id: 'heavy-cream', name: 'Heavy Cream', gPerCup: 238, category: 'Fats & Dairy' },
  { id: 'sour-cream', name: 'Sour Cream / Greek Yogurt', gPerCup: 242, category: 'Fats & Dairy' },
  { id: 'parmesan', name: 'Grated Parmesan Cheese', gPerCup: 100, category: 'Fats & Dairy' },
  { id: 'shredded-cheese', name: 'Shredded Cheddar / Mozzarella', gPerCup: 113, category: 'Fats & Dairy' },
  { id: 'rolled-oats', name: 'Rolled Oats', gPerCup: 90, category: 'Grains' },
  { id: 'white-rice', name: 'Uncooked White Rice', gPerCup: 190, category: 'Grains' },
  { id: 'kosher-salt-dc', name: 'Diamond Crystal Kosher Salt', gPerCup: 135, category: 'Salt & Leaveners' },
  { id: 'kosher-salt-morton', name: 'Morton Kosher Salt', gPerCup: 240, category: 'Salt & Leaveners' },
  { id: 'table-salt', name: 'Fine Table Salt', gPerCup: 288, category: 'Salt & Leaveners' },
  { id: 'baking-powder', name: 'Baking Powder', gPerCup: 192, category: 'Salt & Leaveners' },
  { id: 'baking-soda', name: 'Baking Soda', gPerCup: 220, category: 'Salt & Leaveners' },
  { id: 'instant-yeast', name: 'Instant / Active Dry Yeast', gPerCup: 150, category: 'Salt & Leaveners' },
  { id: 'chocolate-chips', name: 'Chocolate Chips', gPerCup: 170, category: 'Baking' },
  { id: 'peanut-butter', name: 'Creamy Peanut Butter', gPerCup: 258, category: 'Pantry' }
];

export type ScalerUnit = 'cup' | 'tbsp' | 'tsp' | 'ml' | 'g' | 'oz';

export function convertIngredientAmount(
  qty: number,
  unit: ScalerUnit,
  gPerCup: number,
  multiplier: number
): { scaledQty: number; grams: number; ounces: number; cups: number } {
  const scaledQty = qty * multiplier;
  let cups = 0;
  let grams = 0;

  switch (unit) {
    case 'cup':
      cups = scaledQty;
      grams = cups * gPerCup;
      break;
    case 'tbsp':
      cups = scaledQty / 16;
      grams = cups * gPerCup;
      break;
    case 'tsp':
      cups = scaledQty / 48;
      grams = cups * gPerCup;
      break;
    case 'ml':
      cups = scaledQty / 236.588;
      grams = cups * gPerCup;
      break;
    case 'g':
      grams = scaledQty;
      cups = gPerCup > 0 ? grams / gPerCup : 0;
      break;
    case 'oz':
      grams = scaledQty * 28.3495;
      cups = gPerCup > 0 ? grams / gPerCup : 0;
      break;
  }

  return {
    scaledQty: Number(scaledQty.toFixed(2)),
    grams: Number(grams.toFixed(1)),
    ounces: Number((grams / 28.3495).toFixed(2)),
    cups: Number(cups.toFixed(2))
  };
}

// 4. Common Substitutions Reference
export interface SubstitutionEntry {
  category: 'Dairy' | 'Eggs' | 'Leaveners' | 'Acids' | 'Herbs & Spices' | 'Fats & Oils' | 'Sweeteners';
  ingredient: string;
  amount: string;
  substitute: string;
  notes: string;
}

export const SUBSTITUTIONS: SubstitutionEntry[] = [
  { category: 'Dairy', ingredient: 'Buttermilk', amount: '1 cup', substitute: '1 cup milk + 1 tbsp lemon juice or white vinegar', notes: 'Let stand 5–10 minutes until lightly curdled.' },
  { category: 'Dairy', ingredient: 'Buttermilk (baking)', amount: '1 cup', substitute: '3/4 cup plain yogurt + 1/4 cup milk', notes: 'Matches acidity and richness for pancakes/biscuits.' },
  { category: 'Dairy', ingredient: 'Heavy Cream (sauces/soups)', amount: '1 cup', substitute: '3/4 cup whole milk + 1/4 cup melted butter', notes: 'Works for cooking; will not whip.' },
  { category: 'Dairy', ingredient: 'Sour Cream', amount: '1 cup', substitute: '1 cup plain full-fat Greek yogurt', notes: '1:1 swap in baking, dips, and stews.' },
  { category: 'Dairy', ingredient: 'Mascarpone', amount: '1 cup', substitute: '3/4 cup cream cheese + 1/4 cup heavy cream', notes: 'Beat together until smooth.' },
  { category: 'Dairy', ingredient: 'Whole Milk', amount: '1 cup', substitute: '1/2 cup evaporated milk + 1/2 cup water', notes: 'Reliable pantry backup for sauces and custards.' },
  { category: 'Eggs', ingredient: 'Whole Egg (binding/baking)', amount: '1 large', substitute: '1 tbsp ground flaxseed + 3 tbsp warm water', notes: 'Let gel 5 minutes; best in muffins, quick breads, cookies.' },
  { category: 'Eggs', ingredient: 'Whole Egg (moisture/lift)', amount: '1 large', substitute: '1/4 cup unsweetened applesauce or mashed banana', notes: 'Slightly denser crumb; great in spice cakes/brownies.' },
  { category: 'Eggs', ingredient: 'Egg Wash (browning)', amount: '1 egg', substitute: '2 tbsp milk or heavy cream', notes: 'Gives softer golden crust on pies and rolls.' },
  { category: 'Eggs', ingredient: 'Egg Whites (whipped)', amount: '2 whites', substitute: '6 tbsp aquafaba (chickpea liquid) + pinch cream of tartar', notes: 'Whips into stable peaks for meringues and mousses.' },
  { category: 'Leaveners', ingredient: 'Baking Powder', amount: '1 tsp', substitute: '1/4 tsp baking soda + 1/2 tsp cream of tartar', notes: 'Use immediately after mixing.' },
  { category: 'Leaveners', ingredient: 'Self-Rising Flour', amount: '1 cup', substitute: '1 cup AP flour + 1 1/2 tsp baking powder + 1/4 tsp salt', notes: 'Whisk thoroughly before measuring.' },
  { category: 'Leaveners', ingredient: 'Cake Flour', amount: '1 cup', substitute: '1 cup AP flour minus 2 tbsp + 2 tbsp cornstarch', notes: 'Sift twice to aerate and lower protein.' },
  { category: 'Leaveners', ingredient: 'Active Dry Yeast ↔ Instant Yeast', amount: '1 tsp instant', substitute: '1.25 tsp active dry yeast', notes: 'Bloom active dry yeast in warm liquid first.' },
  { category: 'Acids', ingredient: 'Lemon Juice', amount: '1 tbsp', substitute: '1 tbsp lime juice or 2 tsp white wine vinegar', notes: 'Adjust sugar slightly if using vinegar in sweet dishes.' },
  { category: 'Acids', ingredient: 'Red Wine Vinegar', amount: '1 tbsp', substitute: '1 tbsp sherry vinegar or apple cider vinegar', notes: 'Apple cider vinegar is slightly sweeter.' },
  { category: 'Acids', ingredient: 'Rice Vinegar', amount: '1 tbsp', substitute: '1 tbsp apple cider vinegar + pinch of sugar', notes: 'Avoid distilled white vinegar unless diluted.' },
  { category: 'Acids', ingredient: 'Dry White Wine (pan sauces)', amount: '1/2 cup', substitute: '1/2 cup chicken broth + 1 tsp lemon juice', notes: 'Restores acidity and savory depth.' },
  { category: 'Herbs & Spices', ingredient: 'Fresh Herbs → Dried', amount: '1 tbsp fresh', substitute: '1 tsp dried', notes: '3:1 fresh-to-dried ratio; add dried herbs earlier in cooking.' },
  { category: 'Herbs & Spices', ingredient: 'Fresh Ginger', amount: '1 tbsp grated', substitute: '1/4 tsp ground ginger', notes: 'Ground is warmer and less bright than fresh.' },
  { category: 'Herbs & Spices', ingredient: 'Garlic Cloves', amount: '1 clove', substitute: '1/8 tsp garlic powder or 1/2 tsp minced jarred', notes: 'Use powder in rubs/sauces; avoid scorching.' },
  { category: 'Herbs & Spices', ingredient: 'Shallot', amount: '1 medium', substitute: '2 tbsp finely minced yellow onion + tiny pinch garlic', notes: 'Sweeter, milder allium profile.' },
  { category: 'Herbs & Spices', ingredient: 'Italian Seasoning', amount: '1 tbsp', substitute: '1 tsp dried oregano + 1 tsp dried basil + 1/2 tsp thyme + 1/2 tsp rosemary', notes: 'Crush between fingers before adding.' },
  { category: 'Fats & Oils', ingredient: 'Unsalted Butter (baking)', amount: '1 cup', substitute: '7/8 cup neutral oil + 2 tbsp water/milk', notes: 'Oil makes cakes moister but lacks butter flavor.' },
  { category: 'Fats & Oils', ingredient: 'Sesame Oil (finishing)', amount: '1 tsp', substitute: '1 tsp toasted peanut oil or olive oil + toasted sesame seeds', notes: 'Do not use toasted sesame oil for high-heat frying.' },
  { category: 'Sweeteners', ingredient: 'Light Brown Sugar', amount: '1 cup', substitute: '1 cup white sugar + 1 tbsp molasses', notes: 'Use 2 tbsp molasses for dark brown sugar.' },
  { category: 'Sweeteners', ingredient: 'Honey', amount: '1 cup', substitute: '1 cup pure maple syrup or 1 1/4 cup sugar + 1/4 cup water', notes: 'Maple syrup is thinner; reduce other liquids slightly in baking.' },
  { category: 'Sweeteners', ingredient: 'Cornstarch (thickener)', amount: '1 tbsp', substitute: '2 tbsp all-purpose flour or 1 tbsp arrowroot', notes: 'Make a cold slurry before adding to simmering liquid.' }
];

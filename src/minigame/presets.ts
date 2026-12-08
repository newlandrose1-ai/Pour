import { OrderPreset } from './types';

export const ORDER_PRESETS: OrderPreset[] = [
  {
    id: 'easy',
    label: 'Easy Tolerance',
    subtitle: 'Corner Pastry Bag · 250 g ±8%',
    order: {
      targetWeight: 250,
      tolerancePercentage: 0.08, // ±20 g (230–270 g)
      fixedSalePrice: 18,
      ingredientPerGram: 1.0,
    },
  },
  {
    id: 'standard',
    label: 'Standard Tolerance',
    subtitle: 'Daily Hearth Loaf · 500 g ±5%',
    order: {
      targetWeight: 500,
      tolerancePercentage: 0.05, // ±25 g (475–525 g)
      fixedSalePrice: 32,
      ingredientPerGram: 1.0,
    },
  },
  {
    id: 'tight',
    label: 'Tight Tolerance',
    subtitle: 'Artisan Bulk Sack · 750 g ±2.5%',
    order: {
      targetWeight: 750,
      tolerancePercentage: 0.025, // ±18.75 g (731.25–768.75 g)
      fixedSalePrice: 48,
      ingredientPerGram: 1.05,
    },
  },
];

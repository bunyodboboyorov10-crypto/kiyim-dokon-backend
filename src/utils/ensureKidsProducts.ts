import mongoose from 'mongoose';
import { Product } from '../models/Product';
import { Category } from '../models/Category';
import { Branch } from '../models/Branch';
import { Inventory } from '../models/Inventory';
import { generateSlug } from './slugify';

export const KIDS_PRODUCTS_DATA = [
  {
    name: 'Organic Cotton Striped Knit Cardigan',
    slug: generateSlug('Organic Cotton Striped Knit Cardigan'),
    description: 'Fine organic cotton knit striped cardigan featuring ribbed trims, mother-of-pearl buttons, and gentle all-day warmth.',
    sku: 'STY-KID-001',
    brand: 'Zara Kids',
    categorySlug: 'shirts-tops',
    gender: 'kids' as const,
    season: 'autumn' as const,
    price: 420000,
    images: ['https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?w=800&auto=format&fit=crop'],
    variants: [
      { color: 'Cream', size: '4Y', variantSku: 'STY-KID-001-CRM-4Y' },
      { color: 'Cream', size: '6Y', variantSku: 'STY-KID-001-CRM-6Y' },
      { color: 'Navy', size: '8Y', variantSku: 'STY-KID-001-NVY-8Y' },
      { color: 'Navy', size: '10Y', variantSku: 'STY-KID-001-NVY-10Y' },
    ],
    soldCount: 48,
    rating: 4.9,
    numReviews: 14,
    isActive: true,
  },
  {
    name: 'Tailored Mini Trench Coat',
    slug: generateSlug('Tailored Mini Trench Coat'),
    description: 'Iconic double-breasted tailored trench coat scaled for juniors. Crafted from water-repellent structured cotton gabardine with tortoiseshell buckle belt.',
    sku: 'STY-KID-002',
    brand: 'Massimo Dutti Kids',
    categorySlug: 'outerwear',
    gender: 'kids' as const,
    season: 'autumn' as const,
    price: 890000,
    images: ['https://images.unsplash.com/photo-1503919545889-aef636e10ad4?w=800&auto=format&fit=crop'],
    variants: [
      { color: 'Camel Beige', size: '4Y', variantSku: 'STY-KID-002-CAM-4Y' },
      { color: 'Camel Beige', size: '6Y', variantSku: 'STY-KID-002-CAM-6Y' },
      { color: 'Camel Beige', size: '8Y', variantSku: 'STY-KID-002-CAM-8Y' },
      { color: 'Camel Beige', size: '10Y', variantSku: 'STY-KID-002-CAM-10Y' },
    ],
    soldCount: 36,
    rating: 5.0,
    numReviews: 9,
    isActive: true,
  },
  {
    name: 'Pure Linen Summer Shirt & Shorts Set',
    slug: generateSlug('Pure Linen Summer Shirt & Shorts Set'),
    description: 'Airy 100% Mediterranean linen resort set consisting of a camp-collar short-sleeve shirt and matching elasticized drawstring shorts.',
    sku: 'STY-KID-003',
    brand: 'Mango Kids',
    categorySlug: 'shirts-tops',
    gender: 'kids' as const,
    season: 'summer' as const,
    price: 540000,
    images: ['https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?w=800&auto=format&fit=crop'],
    variants: [
      { color: 'Sky Blue', size: '4Y', variantSku: 'STY-KID-003-BLU-4Y' },
      { color: 'Sky Blue', size: '6Y', variantSku: 'STY-KID-003-BLU-6Y' },
      { color: 'White', size: '8Y', variantSku: 'STY-KID-003-WHT-8Y' },
      { color: 'White', size: '10Y', variantSku: 'STY-KID-003-WHT-10Y' },
    ],
    soldCount: 52,
    rating: 4.8,
    numReviews: 15,
    isActive: true,
  },
  {
    name: 'Classic Leather Court Sneakers',
    slug: generateSlug('Classic Leather Court Sneakers'),
    description: 'Clean, minimalist low-profile leather court sneakers with perforated toe box, cushioned memory-foam insole, and non-marking rubber cupsole.',
    sku: 'STY-KID-004',
    brand: 'Nike Kids',
    categorySlug: 'shoes',
    gender: 'kids' as const,
    season: 'all' as const,
    price: 750000,
    images: ['https://images.unsplash.com/photo-1514989940723-e8e51635b782?w=800&auto=format&fit=crop'],
    variants: [
      { color: 'Triple White', size: '30', variantSku: 'STY-KID-004-WHT-30' },
      { color: 'Triple White', size: '32', variantSku: 'STY-KID-004-WHT-32' },
      { color: 'Triple White', size: '34', variantSku: 'STY-KID-004-WHT-34' },
      { color: 'Triple White', size: '36', variantSku: 'STY-KID-004-WHT-36' },
    ],
    soldCount: 84,
    rating: 4.9,
    numReviews: 22,
    isActive: true,
  },
];

let isEnsuring = false;

export const ensureKidsProducts = async (): Promise<void> => {
  if (isEnsuring) return;
  isEnsuring = true;

  try {
    const existingKidsCount = await Product.countDocuments({ gender: 'kids', isActive: true });
    if (existingKidsCount >= 4) {
      isEnsuring = false;
      return;
    }

    // Get categories or create defaults if needed
    const categories = await Category.find();
    const catMap = new Map<string, mongoose.Types.ObjectId>();
    categories.forEach((c) => catMap.set(c.slug, c._id as mongoose.Types.ObjectId));

    // Ensure essential categories exist
    const ensureCategory = async (slug: string, name: string) => {
      if (!catMap.has(slug)) {
        let cat = await Category.findOne({ slug });
        if (!cat) {
          cat = await Category.create({
            name,
            slug,
            image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&auto=format&fit=crop',
          });
        }
        catMap.set(slug, cat._id as mongoose.Types.ObjectId);
      }
    };

    await ensureCategory('shirts-tops', 'Shirts & Tops');
    await ensureCategory('outerwear', 'Outerwear');
    await ensureCategory('shoes', 'Shoes');

    // Get branches
    let branches = await Branch.find({ isActive: true });
    if (branches.length === 0) {
      branches = await Branch.find();
    }

    // Insert or update missing kids items
    for (const item of KIDS_PRODUCTS_DATA) {
      let product = await Product.findOne({ sku: item.sku });
      const catId = catMap.get(item.categorySlug);

      if (!product) {
        product = await Product.create({
          name: item.name,
          slug: item.slug,
          description: item.description,
          sku: item.sku,
          brand: item.brand,
          categoryId: catId,
          gender: item.gender,
          season: item.season,
          price: item.price,
          images: item.images,
          variants: item.variants,
          soldCount: item.soldCount,
          rating: item.rating,
          numReviews: item.numReviews,
          isActive: item.isActive,
        });
      } else if (product.gender !== 'kids' || !product.isActive) {
        product.gender = 'kids';
        product.isActive = true;
        await product.save();
      }

      // Seed inventory across all branches for this product
      if (branches.length > 0 && product) {
        for (const branch of branches) {
          for (const variant of product.variants) {
            const existingInv = await Inventory.findOne({
              productId: product._id,
              branchId: branch._id,
              color: variant.color,
              size: variant.size,
            });

            if (!existingInv) {
              await Inventory.create({
                productId: product._id,
                branchId: branch._id,
                color: variant.color,
                size: variant.size,
                stock: Math.floor(Math.random() * 15) + 18,
                reservedStock: 0,
                lowStockThreshold: 5,
              });
            }
          }
        }
      }
    }
  } catch (err) {
    console.error('[ensureKidsProducts] Error ensuring kids collection:', err);
  } finally {
    isEnsuring = false;
  }
};

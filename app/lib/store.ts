import {
    redisGetProducts,
    redisGetProductById,
    redisInsertProduct,
    redisUpdateProduct,
    redisDeleteProduct,
    redisDeleteAllProducts,
    redisBulkInsertProducts,
    redisReplaceProductsByCategories,
    redisGetUserByEmail,
    redisEmailExists,
    redisInsertUser,
    upsertAdminUser,
    updateUserPassword,
    consumeResetToken,
    storeMode,
    listBackups,
    rollbackLatestBackup,
    getAudit,
    addAudit,
    getMeta,
    setMeta,
} from './redis-store';
import { compareProducts, type ImportComparison } from './product-compare';
import type { StoreProduct, StoreUser } from './types';

export type { StoreProduct as Product, StoreUser as User };
export { storeMode, listBackups, rollbackLatestBackup, getAudit, addAudit, getMeta, setMeta };

/**
 * Thin typed layer over the Redis v2 store (dev file store locally).
 * The old MySQL/XAMPP fallback was removed: Redis is the single source of truth.
 */

export async function getProducts(category?: string): Promise<StoreProduct[]> {
    return redisGetProducts(category);
}

export async function getProductById(id: string): Promise<StoreProduct | undefined> {
    return redisGetProductById(id);
}

export async function productExists(id: string): Promise<boolean> {
    return !!(await redisGetProductById(id));
}

export async function insertProduct(product: StoreProduct): Promise<void> {
    return redisInsertProduct(product);
}

export async function updateProduct(id: string, data: Partial<StoreProduct>): Promise<void> {
    return redisUpdateProduct(id, data);
}

export async function deleteProduct(id: string): Promise<void> {
    return redisDeleteProduct(id);
}

export async function deleteAllProducts(): Promise<void> {
    return redisDeleteAllProducts();
}

export async function bulkInsertProducts(items: StoreProduct[]): Promise<void> {
    return redisBulkInsertProducts(items);
}

/**
 * Smart replace with comparison: preserves IDs for unchanged products, backs up
 * the catalog first, and only touches the categories present in the upload
 * (a laptop sheet replaces laptops only, a PC sheet replaces PC only).
 */
export async function smartReplaceProductsByCategories(
    categories: string[],
    items: StoreProduct[],
    actor?: string
): Promise<ImportComparison> {
    const existing = await getProducts();
    const comparison = compareProducts(existing, items, categories);
    const now = new Date().toISOString();

    const categoryItems = [
        ...comparison.unchangedProducts,
        ...comparison.newProducts.map((p) => ({ ...p, updated_at: now })),
    ];

    await redisReplaceProductsByCategories(categories, categoryItems);
    await setMeta('lastImportAt', now);
    await addAudit(
        'excel_import',
        actor,
        `${categories.join('+')}: +${comparison.new.length} new, -${comparison.deleted.length} removed, ${comparison.unchanged.length} unchanged`
    );

    return comparison;
}

export async function replaceProductsByCategories(categories: string[], items: StoreProduct[]): Promise<void> {
    return redisReplaceProductsByCategories(categories, items);
}

export async function getUserByEmail(email: string): Promise<StoreUser | undefined> {
    return redisGetUserByEmail(email);
}

export async function emailExists(email: string): Promise<boolean> {
    return redisEmailExists(email);
}

export async function insertUser(user: Omit<StoreUser, 'id' | 'created_at'>): Promise<void> {
    return redisInsertUser(user);
}

export { upsertAdminUser, updateUserPassword, consumeResetToken };

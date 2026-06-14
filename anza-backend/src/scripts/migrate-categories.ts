/**
 * Migration runner for permission categories
 * Usage: npm run migrate:categories
 */

import { migratePermissionCategories } from '../modules/dashboard/seeder/migrate-permission-categories';

async function main() {
    console.log('🚀 Starting permission categories migration...');

    try {
        await migratePermissionCategories();
        console.log('✅ Migration completed successfully!');
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

main().catch(console.error);
import { prisma } from "../../../prisma";

/**
 * Migration script to create permission categories and migrate existing permissions
 * This script is safe to run multiple times (idempotent)
 */

export async function migratePermissionCategories() {
    console.log('🔄 Starting permission categories migration...');

    try {
        // Step 1: Create default permission categories
        await createDefaultCategories();

        // Step 2: Migrate existing permissions to categories
        await migrateExistingPermissions();

        // Step 3: Validate migration
        await validateMigration();

        console.log('✅ Permission categories migration completed successfully!');
    } catch (error) {
        console.error('❌ Migration failed:', error);
        throw error;
    }
}

/**
 * Create default permission categories based on the Figma design
 */
async function createDefaultCategories() {
    console.log('📁 Creating default permission categories...');

    const defaultCategories = [
        {
            name: "User Management",
            description: "User-related permissions including viewing, editing, and managing user accounts"
        },
        {
            name: "Content Management",
            description: "Content and post management permissions including creation, editing, and deletion"
        },
        {
            name: "Moderation",
            description: "Community moderation tools including reports, comments, and content review"
        },
        {
            name: "Analytics",
            description: "Analytics and reporting permissions for viewing platform statistics"
        },
        {
            name: "Settings",
            description: "System configuration and administrative settings management"
        }
    ];

    for (const category of defaultCategories) {
        const created = await prisma.permissionCategory.upsert({
            where: { name: category.name },
            create: {
                name: category.name,
                description: category.description,
                isActive: true
            },
            update: {
                description: category.description,
                isActive: true
            }
        });

        console.log(`  ✓ Category: ${created.name}`);
    }
}

/**
 * Migrate existing permissions to appropriate categories based on module
 */
async function migrateExistingPermissions() {
    console.log('🔗 Migrating existing permissions to categories...');

    // Define module to category mapping
    const moduleToCategory: Record<string, string> = {
        'USER': 'User Management',
        'POST': 'Content Management',
        'COMMENT': 'Content Management',
        'LIKE': 'Content Management',
        'REPORT': 'Moderation',
        'NOTIFICATION': 'Settings',
        'SETTING': 'Settings',
        'ROLE': 'Settings',
        'PERMISSION': 'Settings'
    };

    // Get all categories for mapping
    const categories = await prisma.permissionCategory.findMany();
    const categoryMap = new Map(categories.map(cat => [cat.name, cat.id]));

    // Get all permissions that don't have a category assigned
    const unassignedPermissions = await prisma.permission.findMany({
        where: { categoryId: null }
    });

    console.log(`  Found ${unassignedPermissions.length} unassigned permissions`);

    for (const permission of unassignedPermissions) {
        let categoryName = 'Settings'; // Default category

        // Try to map based on module
        if (permission.module && moduleToCategory[permission.module]) {
            categoryName = moduleToCategory[permission.module];
        }
        // Try to map based on permission name patterns
        else if (permission.name) {
            categoryName = getCategoryFromPermissionName(permission.name);
        }

        const categoryId = categoryMap.get(categoryName);

        if (categoryId) {
            await prisma.permission.update({
                where: { id: permission.id },
                data: { categoryId }
            });

            console.log(`  ✓ ${permission.name} → ${categoryName}`);
        } else {
            console.warn(`  ⚠️  Could not find category: ${categoryName} for permission: ${permission.name}`);
        }
    }
}

/**
 * Determine category based on permission name patterns
 */
function getCategoryFromPermissionName(permissionName: string): string {
    const name = permissionName.toLowerCase();

    if (name.includes('user') || name.includes('profile') || name.includes('account')) {
        return 'User Management';
    }

    if (name.includes('post') || name.includes('content') || name.includes('comment') || name.includes('like')) {
        return 'Content Management';
    }

    if (name.includes('report') || name.includes('moderate') || name.includes('ban') || name.includes('block')) {
        return 'Moderation';
    }

    if (name.includes('analytic') || name.includes('stat') || name.includes('metric') || name.includes('dashboard')) {
        return 'Analytics';
    }

    if (name.includes('setting') || name.includes('config') || name.includes('role') || name.includes('permission')) {
        return 'Settings';
    }

    // Default fallback
    return 'Settings';
}

/**
 * Validate that the migration was successful
 */
async function validateMigration() {
    console.log('🔍 Validating migration...');

    // Check that all categories were created
    const categoryCount = await prisma.permissionCategory.count();
    console.log(`  ✓ Created ${categoryCount} categories`);

    // Check how many permissions are now categorized
    const categorizedCount = await prisma.permission.count({
        where: { categoryId: { not: null } }
    });

    const uncategorizedCount = await prisma.permission.count({
        where: { categoryId: null }
    });

    console.log(`  ✓ Categorized permissions: ${categorizedCount}`);
    console.log(`  ✓ Uncategorized permissions: ${uncategorizedCount}`);

    // Show category distribution
    const categoryStats = await prisma.permissionCategory.findMany({
        include: {
            _count: {
                select: { permissions: true }
            }
        }
    });

    console.log('  📊 Category distribution:');
    for (const category of categoryStats) {
        console.log(`    - ${category.name}: ${category._count.permissions} permissions`);
    }
}

/**
 * Rollback function to remove categories (for testing/development)
 */
export async function rollbackPermissionCategories() {
    console.log('🔄 Rolling back permission categories migration...');

    try {
        // Remove category assignments from permissions
        await prisma.permission.updateMany({
            where: { categoryId: { not: null } },
            data: { categoryId: null }
        });

        // Delete all permission categories
        await prisma.permissionCategory.deleteMany();

        console.log('✅ Rollback completed successfully!');
    } catch (error) {
        console.error('❌ Rollback failed:', error);
        throw error;
    }
}

// Export for direct execution
if (require.main === module) {
    migratePermissionCategories()
        .then(() => process.exit(0))
        .catch((error) => {
            console.error(error);
            process.exit(1);
        });
}
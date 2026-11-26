import '../config';
import { prisma } from '../lib/prisma';
import { grantSuperAdmin, listSuperAdmins, removeSuperAdmin } from '../modules/admin/super-admins';

// Super admins see every workspace on the hidden /admin page. Run on the server, against its database.
// pnpm super-admin you@company.com
// pnpm super-admin --remove you@company.com
// pnpm super-admin --list
async function main(): Promise<void> {
  const args = process.argv.slice(2).filter((arg) => arg !== '--');
  const [first, second] = args;
  if (first === '--list') {
    const admins = await listSuperAdmins();
    if (admins.length === 0) console.log('No super admins yet.');
    for (const admin of admins) {
      const note = admin.status === 'active' ? '' : `  (${admin.status})`;
      console.log(`${admin.email}${admin.name ? `  ${admin.name}` : ''}${note}`);
    }
  } else if (first === '--remove' && second) {
    const { user, changed } = await removeSuperAdmin(second);
    console.log(
      changed ? `${user.email} is no longer a super admin.` : `${user.email} was not one.`,
    );
  } else if (first && !first.startsWith('--')) {
    const { user, changed } = await grantSuperAdmin(first);
    console.log(
      changed
        ? `${user.email} is now a super admin. They see Admin in the sidebar after reloading the app.`
        : `${user.email} already was one.`,
    );
  } else {
    console.log('Usage: pnpm super-admin <email> | --remove <email> | --list');
    process.exitCode = 1;
  }
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

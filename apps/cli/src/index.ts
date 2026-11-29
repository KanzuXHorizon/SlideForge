import { writeDatabaseSnapshot } from '@slideforge/service';

const [operation, source, destination, ...extra] = process.argv.slice(2);
if (!['backup', 'restore'].includes(operation ?? '') || !source || !destination || extra.length) {
  console.error('Usage: pnpm local-data <backup|restore> <source.sqlite> <new-destination.sqlite>');
  process.exitCode = 2;
} else {
  try {
    await writeDatabaseSnapshot(source, destination);
    console.log(operation === 'backup' ? 'Backup created.' : 'Database recovered to the new destination.');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    const reason = code === 'EEXIST'
      ? 'Choose a destination that does not exist.'
      : 'Check the source database and destination directory permissions.';
    console.error(`Local database operation failed. ${reason}`);
    process.exitCode = 1;
  }
}

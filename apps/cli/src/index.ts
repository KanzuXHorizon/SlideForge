import { maxArchiveBytes, Studio, writeDatabaseSnapshot } from '@slideforge/service';
import { publishFile, readLocalArchive } from './files.js';

async function main(args: string[]) {
  const [operation, database, argument, output, ...extra] = args;
  if ((operation === 'backup' || operation === 'restore') && database && argument && output === undefined) {
    await writeDatabaseSnapshot(database, argument);
    console.log(operation === 'backup' ? 'Backup created.' : 'Database recovered to the new destination.');
  } else if (operation === 'export-native' && database && argument && output && !extra.length) {
    const studio = new Studio(database);
    try {
      await publishFile(output, await studio.encodeNative(argument));
      console.log('Portable presentation exported.');
    } finally {
      studio.close();
    }
  } else if ((operation === 'import-native' || operation === 'import-raw' || operation === 'import-pptx') && database && argument && output === undefined) {
    const bytes = await readLocalArchive(argument, maxArchiveBytes);
    const studio = new Studio(database);
    try {
      if (operation === 'import-native') {
        await studio.importNative(bytes);
        console.log('Portable presentation imported.');
      } else {
        const { report } = operation === 'import-pptx' ? await studio.importPptx(bytes) : await studio.importRaw(bytes);
        console.log(JSON.stringify(report, null, 2));
      }
    } finally {
      studio.close();
    }
  } else {
    console.error('Usage: pnpm local-data <backup|restore> <source.sqlite> <new-destination.sqlite>');
    console.error('       pnpm local-data export-native <source.sqlite> <deck-id> <new-file.slideforge>');
    console.error('       pnpm local-data import-native <database.sqlite> <file.slideforge>');
    console.error('       pnpm local-data import-raw <database.sqlite> <local-reference.zip>');
    console.error('       pnpm local-data import-pptx <database.sqlite> <local-presentation.pptx>');
    process.exitCode = 2;
  }
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  const code = (error as NodeJS.ErrnoException).code;
  const reason = code === 'EEXIST'
    ? 'Choose a destination that does not exist.'
    : 'Check the database, input file and destination directory permissions.';
  console.error(`Local database operation failed. ${reason}`);
  process.exitCode = 1;
}

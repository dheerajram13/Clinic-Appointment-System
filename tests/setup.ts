import { afterEach } from 'vitest';
import { closeDb } from '../src/db/client';

// Reset the DB singleton after each test so every test gets a clean in-memory DB
afterEach(() => {
  closeDb();
});

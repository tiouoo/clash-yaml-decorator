import { handle } from '@hono/vercel';
import app from '../../src/index.js';

export const fetch = handle(app);

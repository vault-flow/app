import { Router } from 'express';
import { sampleMemory } from '../metrics';
import { getBrowserInstance } from '../browser/context-manager';
import { asyncRoute } from '../http/errors';

/**
 * Runtime memory snapshot for the info page (node / browser / system,
 * plus a short rolling series for the trend line).
 */
export const metricsRouter: Router = Router();

metricsRouter.get('/api/metrics', asyncRoute(async () => sampleMemory(getBrowserInstance)));

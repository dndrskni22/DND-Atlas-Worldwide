import express from 'express';
import { createCargoTraceApiRouter } from '../src/api/cargoTraceRouter';

const app = express();
app.use('/api', createCargoTraceApiRouter());

export default app;

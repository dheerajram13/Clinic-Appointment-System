import { Router } from 'express';
import appointmentsRouter from './appointments';
import cliniciansRouter from './clinicians';

const router = Router();

router.use('/appointments', appointmentsRouter);
router.use('/clinicians',   cliniciansRouter);

export default router;

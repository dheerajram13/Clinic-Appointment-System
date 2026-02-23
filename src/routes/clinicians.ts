import { Router } from 'express';
import { getClinicianSchedule } from '../controllers/clinicians.controller';
import { requireRole } from '../middleware/requireRole';

const router = Router();

// Clinician or admin views a clinician's upcoming schedule
router.get('/:id/appointments', requireRole('clinician', 'admin'), getClinicianSchedule);

export default router;

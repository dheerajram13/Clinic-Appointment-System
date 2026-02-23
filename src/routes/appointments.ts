import { Router } from 'express';
import { bookAppointment, listAllAppointmentsHandler } from '../controllers/appointments.controller';
import { requireRole } from '../middleware/requireRole';

const router = Router();

// Patient books an appointment
router.post('/', requireRole('patient'), bookAppointment);

// Admin lists all upcoming appointments
router.get('/', requireRole('admin'), listAllAppointmentsHandler);

export default router;

import express from 'express';
import { getUsersAndActivity } from '../controllers/adminController.js';

const adminRouter = express.Router();

adminRouter.get('/users-activity', getUsersAndActivity);

export default adminRouter;

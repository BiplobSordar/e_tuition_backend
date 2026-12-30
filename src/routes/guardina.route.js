import express from "express";


import { checkAuth } from "../middlewares/auth.middleware.js";
import { createGuardianRequest, getGuardianDashboard, getGuardianRequests ,getGuardianStudents,getStudentProgress,updateRequestStatus} from "../controllers/guardian.Controller.js";



const router = express.Router();



router.get('/',checkAuth,getGuardianDashboard);
router.get('/students', checkAuth, getGuardianStudents);
router.get("/guardian-requests", checkAuth, getGuardianRequests);
router.post("/guardian-requests", checkAuth, createGuardianRequest);
router.put('/guardian-requests/:id', checkAuth, updateRequestStatus);
router.get('/students/:studentId/progress', checkAuth, getStudentProgress);
export default router;

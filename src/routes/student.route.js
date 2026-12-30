import express from "express";

import { checkAuth } from "../middlewares/auth.middleware.js";
import { sendGuardianRequest } from "../controllers/student.controller.js";


const router = express.Router();



router.post("/guardian-request", checkAuth,sendGuardianRequest);


export default router;

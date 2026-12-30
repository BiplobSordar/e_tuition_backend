import GuardianRequest from "../models/GuardianRequest.js";
import User from "../models/User.js";

export const sendGuardianRequest = async (req, res) => {
  try {
    const studentId = req.user.id; // logged in student
    const { guardianEmail, relation } = req.body;

    if (!guardianEmail) {
      return res.status(400).json({
        success: false,
        message: "Guardian email is required",
      });
    }

    // check guardian user
    const guardian = await User.findOne({ email: guardianEmail });

    if (!guardian) {
      return res.status(404).json({
        success: false,
        message: "Guardian account not found with this email",
      });
    }

    if (guardian.role !== "guardian") {
      return res.status(400).json({
        success: false,
        message: "This user is not registered as a guardian",
      });
    }

    // check if request already exists
    const existingRequest = await GuardianRequest.findOne({
      student: studentId,
      guardian: guardian._id,
      status: "pending",
    });

    if (existingRequest) {
      return res.status(400).json({
        success: false,
        message: "Guardian request already sent",
      });
    }

    // create request
    const request = await GuardianRequest.create({
      student: studentId,
      guardian: guardian._id,
      relation,
      requestedBy: "student",
    });

    res.status(201).json({
      success: true,
      message: "Guardian request sent successfully",
      request,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};
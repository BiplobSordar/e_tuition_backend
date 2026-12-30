import User from "../models/User.js";
import Tuition from "../models/Tutions.js";
import GuardianRequest from "../models/GuardianRequest.js";


export const getGuardianRequests = async (req, res) => {
  try {
    const guardianId = req.user.id;

    const requests = await GuardianRequest.find({ guardian: guardianId })
      .populate('student', 'name email studentProfile')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: requests });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

export const getGuardianDashboard = async (req, res) => {
  try {
    const guardianId = req.user.id;

    // Fetch guardian with populated students (guardianOf)
    const guardian = await User.findById(guardianId)
      .populate({
        path: 'guardianOf',
        select: 'name email studentProfile guardianOf',
        populate: {
          path: 'studentProfile',
          select: 'grade subjectsInterested',
        },
      });

    if (!guardian) {
      return res.status(404).json({ message: 'Guardian not found' });
    }

    const students = guardian.guardianOf || [];

    // Calculate stats
    const totalStudents = students.length;
    let totalProgress = 0;
    let activeTuitions = 0;
    let pendingPayments = 0;

    // For each student, we need to fetch their tuitions (for progress and payments)
    for (const student of students) {
      // Get student's progress (if stored in studentProfile, else compute from tuitions)
      const progress = student.studentProfile?.progress || 0; // Assuming a progress field exists
      totalProgress += progress;

      // Count active tuitions (assume any tuition with status not completed/cancelled)
      const tuitions = await Tuition.find({
        postedBy: student._id,
        status: { $in: ['assigned', 'in-progress'] },
      });
      if (tuitions.length > 0) activeTuitions += 1;

      // Calculate pending payments (unpaid fees)
      const unpaidTuitions = await Tuition.find({
        postedBy: student._id,
        paymentStatus: 'unpaid',
      });
      const sumUnpaid = unpaidTuitions.reduce((sum, t) => sum + (t.totalFee || 0), 0);
      pendingPayments += sumUnpaid;
    }

    const avgProgress = totalStudents > 0 ? Math.round(totalProgress / totalStudents) : 0;

    // Prepare student list for the table
    const studentList = students.map((student) => ({
      id: student._id,
      name: student.name,
      grade: student.studentProfile?.grade || 'N/A',
      subjects: student.studentProfile?.subjectsInterested || [],
      progress: student.studentProfile?.progress || 0,
      lastActive: student.lastActive || student.createdAt, // placeholder
    }));

    // (Optional) Recent notifications / events – you can fetch from a separate model
    const recentNotifications = [
      { description: 'Rafiq completed Mathematics assignment.', timeAgo: '2 hours ago' },
      { description: 'New tuition request for Sumaiya.', timeAgo: 'Yesterday' },
      { description: 'Payment due for Tanvir\'s tuition.', timeAgo: '3 days ago' },
    ];
    const upcomingEvents = [
      { description: 'Parent-Teacher Meeting', date: 'March 25, 2024' },
      { description: 'Mid-term Exam Starts', date: 'April 5, 2024' },
    ];

    res.status(200).json({
      success: true,
      data: {
        totalStudents,
        activeTuitions,
        avgProgress,
        pendingPayments,
        students: studentList,
        recentNotifications,
        upcomingEvents,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
 
export const getStudentProgress = async (req, res) => {
  try {
    const { studentId } = req.params;
    const guardianId = req.user.id;

    // 1. Check that the guardian has access to this student
    const guardian = await User.findById(guardianId).select('guardianOf');
    if (!guardian || !guardian.guardianOf.includes(studentId)) {
      return res.status(403).json({ message: 'You do not have access to this student' });
    }

    // 2. Fetch the student
    const student = await User.findById(studentId).populate('studentProfile');
    if (!student || student.role !== 'student') {
      return res.status(404).json({ message: 'Student not found' });
    }

    // 3. Fetch the student's tuitions (optional)
    const tuitions = await Tuition.find({ postedBy: studentId });

    // 4. Compute progress data (mock for now, but structure is ready)
    // In a real app, you'd have a Progress model or aggregate from assignments, tests, etc.
    // Here we'll simulate data similar to the mockProgressData used before.
    // We'll use the student's ID as key to match the mock data for demonstration.
    const mockProgressData = {
      "s1": {
        name: student.name,
        grade: student.studentProfile?.grade || 'N/A',
        overallProgress: 75,
        subjects: [
          { name: "Math", progress: 80, assignmentsCompleted: 12, totalAssignments: 15 },
          { name: "Physics", progress: 70, assignmentsCompleted: 7, totalAssignments: 10 },
          { name: "Chemistry", progress: 65, assignmentsCompleted: 8, totalAssignments: 12 },
        ],
        attendance: 92,
        assignmentsCompleted: 27,
        totalAssignments: 37,
        recentActivities: [
          { date: "2024-03-20", description: "Completed Math assignment: Algebra", type: "assignment" },
          { date: "2024-03-19", description: "Attended Physics class", type: "attendance" },
          { date: "2024-03-18", description: "Submitted Chemistry lab report", type: "assignment" },
        ],
        upcoming: [
          { date: "2024-03-25", description: "Math exam", type: "exam" },
          { date: "2024-03-28", description: "Physics quiz", type: "quiz" },
        ],
      },
      "s2": {
        // ... similar for s2, s3, etc.
      },
      // Add more as needed
    };

    // Fallback if student ID not in mock data
    const data = mockProgressData[studentId] || {
      name: student.name,
      grade: student.studentProfile?.grade || 'N/A',
      overallProgress: 0,
      subjects: [],
      attendance: 0,
      assignmentsCompleted: 0,
      totalAssignments: 0,
      recentActivities: [],
      upcoming: [],
    };

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

export const createGuardianRequest = async (req, res) => {
  try {
    const guardianId = req.user.id;
    const { studentEmail, relation, canViewProgress = true } = req.body;

    // 1. Validate input
    if (!studentEmail || !relation) {
      return res.status(400).json({ message: 'Student email and relation are required' });
    }

    // 2. Check that the logged‑in user is a guardian
    const guardian = await User.findById(guardianId);
    if (!guardian || guardian.role !== 'guardian') {
      return res.status(403).json({ message: 'Only guardians can send requests' });
    }

    // 3. Find the student by email (case‑insensitive)
    const student = await User.findOne({ email: studentEmail.toLowerCase(), role: 'student' });
    if (!student) {
      return res.status(404).json({ message: 'No student found with that email' });
    }

    // 4. Prevent self‑request
    if (student._id.toString() === guardianId.toString()) {
      return res.status(400).json({ message: 'You cannot request to be your own guardian' });
    }

    // 5. Check if the guardian is already linked to this student
    const alreadyGuardian = student.guardians.some(
      (g) => g.guardianId.toString() === guardianId.toString()
    );
    if (alreadyGuardian) {
      return res.status(400).json({ message: 'You are already a guardian of this student' });
    }

    // 6. Check for an existing pending request
    const existingRequest = await GuardianRequest.findOne({
      student: student._id,
      guardian: guardianId,
      status: 'pending',
    });
    if (existingRequest) {
      return res.status(400).json({ message: 'A pending request already exists' });
    }

    // 7. Create the request
    const request = new GuardianRequest({
      student: student._id,
      guardian: guardianId,
      relation,
      requestedBy: 'guardian',
      status: 'pending',
    });
    await request.save();

    // Populate student info for the response (optional)
    const populatedRequest = await GuardianRequest.findById(request._id)
      .populate('student', 'name email');

    res.status(201).json({
      success: true,
      message: 'Guardian request sent successfully',
      data: populatedRequest,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

export const  getGuardianStudents = async (req, res) => {
  try {
    const guardianId = req.user.id;

    // Fetch guardian with populated students
    const guardian = await User.findById(guardianId).populate({
      path: 'guardianOf',
      select: 'name email studentProfile updatedAt',
      populate: {
        path: 'studentProfile',
        select: 'grade subjectsInterested progress',
      },
    });

    if (!guardian) {
      return res.status(404).json({ message: 'Guardian not found' });
    }

    const students = guardian.guardianOf || [];

    // For each student, we need to fetch their tuitions
    const studentDetails = await Promise.all(students.map(async (student) => {
      // Fetch tuitions where student is the poster (postedBy) or assigned student? Since guardian is linked to the student, the student is the one who posted tuition.
      const tuitions = await Tuition.find({ postedBy: student._id }).sort({ createdAt: -1 });

      // Determine tuition status and tutor
      let tuitionStatus = 'inactive';
      let tutorName = null;

      // Find active tuition (status in ['assigned', 'in-progress'])
      const activeTuition = tuitions.find(t => ['assigned', 'in-progress'].includes(t.status));
      if (activeTuition) {
        tuitionStatus = 'active';
        if (activeTuition.assignedTutor) {
          // Populate tutor name
          const tutor = await User.findById(activeTuition.assignedTutor).select('name');
          tutorName = tutor ? tutor.name : null;
        }
      } else {
        // Check for pending tuition (status in ['pending_approval', 'open'])
        const pendingTuition = tuitions.find(t => ['pending_approval', 'open'].includes(t.status));
        if (pendingTuition) {
          tuitionStatus = 'pending';
        }
      }

      // Progress: use from studentProfile if available, else 0
      const progress = student.studentProfile?.progress || 0;

      // Subjects: from studentProfile.subjectsInterested or default []
      const subjects = student.studentProfile?.subjectsInterested || [];

      // Last active: use student.updatedAt or fallback to createdAt
      const lastActive = student.updatedAt ? new Date(student.updatedAt).toLocaleDateString() : new Date(student.createdAt).toLocaleDateString();

      return {
        id: student._id,
        name: student.name,
        grade: student.studentProfile?.grade || 'N/A',
        subjects,
        progress,
        lastActive,
        tuitionStatus,
        tutor: tutorName,
      };
    }));

    // Calculate stats
    const totalStudents = studentDetails.length;
    const activeTuitions = studentDetails.filter(s => s.tuitionStatus === 'active').length;
    const pendingTuitions = studentDetails.filter(s => s.tuitionStatus === 'pending').length;
    const avgProgress = totalStudents > 0 ? Math.round(studentDetails.reduce((acc, s) => acc + s.progress, 0) / totalStudents) : 0;

    res.status(200).json({
      success: true,
      data: {
        totalStudents,
        activeTuitions,
        pendingTuitions,
        avgProgress,
        students: studentDetails,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
export const updateRequestStatus = async (req, res) => {
  try {
    const { id: requestId } = req.params;
    const { status } = req.body; // 'accepted' or 'rejected'
    const guardianId = req.user.id;

    // 1. Find the request and ensure it belongs to the current guardian
    const request = await GuardianRequest.findById(requestId);
    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }
    if (request.guardian.toString() !== guardianId.toString()) {
      return res.status(403).json({ message: 'Unauthorized to modify this request' });
    }
    if (request.status !== 'pending') {
      return res.status(400).json({ message: 'Request has already been processed' });
    }

    // 2. Update request status
    request.status = status;
    await request.save();

    // 3. If accepted, update the user models
    if (status === 'accepted') {
      const studentId = request.student;
      const guardianIdObj = request.guardian;
      const relation = request.relation;

      // Fetch student and guardian
      const student = await User.findById(studentId);
      const guardian = await User.findById(guardianIdObj);

      if (!student || !guardian) {
        return res.status(404).json({ message: 'Student or guardian not found' });
      }

      // Add to student's guardians array (if not already present)
      const alreadyGuardian = student.guardians.some(
        (g) => g.guardianId.toString() === guardianIdObj.toString()
      );
      if (!alreadyGuardian) {
        student.guardians.push({
          guardianId: guardianIdObj,
          relation,
          canViewProgress: true, // default permission
          addedAt: new Date(),
        });
        await student.save();
      }

      // Add to guardian's guardianOf array (if not already present)
      if (!guardian.guardianOf.includes(studentId)) {
        guardian.guardianOf.push(studentId);
        // Also update guardianProfile.studentsUnderCare if it exists
        if (guardian.guardianProfile) {
          if (!guardian.guardianProfile.studentsUnderCare) {
            guardian.guardianProfile.studentsUnderCare = [];
          }
          if (!guardian.guardianProfile.studentsUnderCare.includes(studentId)) {
            guardian.guardianProfile.studentsUnderCare.push(studentId);
          }
        }
        await guardian.save();
      }
    }

    res.status(200).json({
      success: true,
      message: `Request ${status} successfully`,
      data: request,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
const express = require('express');
const AccessRequest = require('../models/AccessRequest');
const User = require('../models/User');
const { auth } = require('./authRoutes');

const router = express.Router();

// Owner sends an access request to an employee email
router.post('/request', auth, async (req, res) => {
  try {
    const { email } = req.body;
    
    // Check if the current user is an owner
    const owner = await User.findById(req.user.id);
    if (owner.role !== 'owner') {
      return res.status(403).json({ message: 'Only owners can send access requests' });
    }

    // Check if the target email exists
    const employee = await User.findOne({ email });
    if (!employee) {
      return res.status(404).json({ message: 'Email not registered' });
    }

    // Check if the target email belongs to an owner
    if (employee.role === 'owner') {
      return res.status(400).json({ message: 'This email is registered as an owner, not an employee' });
    }

    // Check if there is already a pending request
    const existingRequest = await AccessRequest.findOne({ ownerId: req.user.id, employeeEmail: email, status: 'pending' });
    if (existingRequest) {
      return res.status(400).json({ message: 'A pending request already exists for this employee' });
    }

    // Check if already accepted
    const acceptedRequest = await AccessRequest.findOne({ ownerId: req.user.id, employeeEmail: email, status: 'accepted' });
    if (acceptedRequest) {
      return res.status(400).json({ message: 'This employee is already in your group' });
    }

    const newRequest = new AccessRequest({
      ownerId: req.user.id,
      employeeEmail: email,
      status: 'pending'
    });

    await newRequest.save();
    res.status(201).json({ message: 'Access request sent successfully' });

  } catch (error) {
    console.error('Error sending access request:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Employee gets pending access requests
router.get('/requests', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (user.role !== 'employee') {
      return res.status(403).json({ message: 'Only employees can fetch requests' });
    }

    const requests = await AccessRequest.find({ employeeEmail: user.email, status: 'pending' })
      .populate('ownerId', 'name email');
      
    res.json(requests);
  } catch (error) {
    console.error('Error fetching access requests:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Owner gets their sent access requests
router.get('/owner-requests', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (user.role !== 'owner') {
      return res.status(403).json({ message: 'Only owners can fetch these requests' });
    }

    const requests = await AccessRequest.find({ ownerId: user._id }).sort({ createdAt: -1 });
    
    // Attach employee names
    const emails = requests.map(r => r.employeeEmail);
    const employees = await User.find({ email: { $in: emails } }, 'name email');
    
    const emailToNameMap = {};
    employees.forEach(emp => {
      emailToNameMap[emp.email] = emp.name;
    });

    const requestsWithNames = requests.map(r => ({
      _id: r._id,
      employeeEmail: r.employeeEmail,
      employeeName: emailToNameMap[r.employeeEmail] || 'Unknown',
      status: r.status,
      createdAt: r.createdAt
    }));

    res.json(requestsWithNames);
  } catch (error) {
    console.error('Error fetching owner requests:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Employee responds to an access request (accept/decline)
router.post('/respond', auth, async (req, res) => {
  try {
    const { requestId, action } = req.body; // action can be 'accepted' or 'declined'

    if (!['accepted', 'declined'].includes(action)) {
      return res.status(400).json({ message: 'Invalid action' });
    }

    const user = await User.findById(req.user.id);
    
    const accessRequest = await AccessRequest.findById(requestId);
    if (!accessRequest) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (accessRequest.employeeEmail !== user.email) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    accessRequest.status = action;
    await accessRequest.save();

    if (action === 'accepted') {
      // Connect employee to owner
      user.connectedOwner = accessRequest.ownerId;
      await user.save();
    }

    res.json({ message: `Request ${action} successfully` });
  } catch (error) {
    console.error('Error responding to request:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get current connection info (Optional: fetch who the employee is connected to)
router.get('/connection', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate('connectedOwner', 'name email');
    res.json({ connectedOwner: user.connectedOwner });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all users in the current group
router.get('/group', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    let ownerId;

    if (user.role === 'owner') {
      ownerId = user._id;
    } else if (user.role === 'employee') {
      if (!user.connectedOwner) {
        return res.json({ owner: null, employees: [] });
      }
      ownerId = user.connectedOwner;
    } else {
      return res.status(403).json({ message: 'Invalid role' });
    }

    // Fetch the owner details
    const owner = await User.findById(ownerId, 'name email role');
    if (!owner) {
      return res.status(404).json({ message: 'Owner not found' });
    }

    // Fetch all employees connected to this owner
    const employees = await User.find({ connectedOwner: ownerId }, 'name email role');

    res.json({
      owner: owner,
      employees: employees
    });
  } catch (error) {
    console.error('Error fetching group:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Owner removes an employee from their group
router.delete('/remove-employee/:id', auth, async (req, res) => {
  try {
    const owner = await User.findById(req.user.id);
    if (owner.role !== 'owner') {
      return res.status(403).json({ message: 'Only owners can remove employees' });
    }

    const employeeId = req.params.id;
    const employee = await User.findById(employeeId);
    
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    if (employee.connectedOwner?.toString() !== owner._id.toString()) {
      return res.status(403).json({ message: 'This employee is not in your group' });
    }

    // Remove connection
    employee.connectedOwner = null;
    await employee.save();

    // Also update the AccessRequest to declined or delete it
    await AccessRequest.deleteMany({ ownerId: owner._id, employeeEmail: employee.email });

    res.json({ message: 'Employee removed successfully' });
  } catch (error) {
    console.error('Error removing employee:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

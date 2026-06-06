'use strict';

const express = require('express');
const router = express.Router();
const {
  getTeams, getTeamById, createTeam, updateTeam, deleteTeam,
  addMember, removeMember, getTeamTasks,
} = require('../controllers/teamController');
const { authenticate } = require('../middleware/auth');
const { createTeamValidator, updateTeamValidator, addMemberValidator } = require('../validators/teamValidators');
const { validate } = require('../middleware/validate');

router.use(authenticate);

router.get('/', getTeams);
router.get('/:id', getTeamById);
router.post('/', createTeamValidator, validate, createTeam);
router.put('/:id', updateTeamValidator, validate, updateTeam);
router.delete('/:id', deleteTeam);

// Members management
router.post('/:id/members', addMemberValidator, validate, addMember);
router.delete('/:id/members/:userId', removeMember);

// Team tasks
router.get('/:id/tasks', getTeamTasks);

module.exports = router;

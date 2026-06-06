'use strict';

const { body, param } = require('express-validator');

const createTeamValidator = [
  body('name')
    .trim()
    .notEmpty().withMessage('Team name is required.')
    .isLength({ min: 2, max: 100 }).withMessage('Team name must be 2–100 characters.'),

  body('description').optional().trim(),
];

const updateTeamValidator = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 }).withMessage('Team name must be 2–100 characters.'),

  body('description').optional().trim(),
];

const addMemberValidator = [
  body('user_id')
    .notEmpty().withMessage('User ID is required.')
    .isUUID().withMessage('User ID must be a valid UUID.'),

  body('role')
    .optional()
    .isIn(['admin', 'member']).withMessage('Role must be admin or member.'),
];

module.exports = { createTeamValidator, updateTeamValidator, addMemberValidator };

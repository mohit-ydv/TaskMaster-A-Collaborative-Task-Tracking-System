'use strict';

const { body, query } = require('express-validator');

const VALID_STATUSES = ['todo', 'in_progress', 'in_review', 'done', 'cancelled'];
const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const VALID_SORT_FIELDS = ['created_at', 'updated_at', 'due_date', 'priority', 'status', 'title'];

const createTaskValidator = [
  body('title')
    .trim()
    .notEmpty().withMessage('Title is required.')
    .isLength({ max: 200 }).withMessage('Title must not exceed 200 characters.'),

  body('description')
    .optional()
    .trim(),

  body('status')
    .optional()
    .isIn(VALID_STATUSES).withMessage(`Status must be one of: ${VALID_STATUSES.join(', ')}`),

  body('priority')
    .optional()
    .isIn(VALID_PRIORITIES).withMessage(`Priority must be one of: ${VALID_PRIORITIES.join(', ')}`),

  body('due_date')
    .optional()
    .isISO8601().withMessage('Due date must be a valid ISO 8601 date.')
    .toDate(),

  body('assignee_id')
    .optional()
    .isUUID().withMessage('Assignee ID must be a valid UUID.'),

  body('team_id')
    .optional()
    .isUUID().withMessage('Team ID must be a valid UUID.'),

  body('tags')
    .optional()
    .isArray().withMessage('Tags must be an array.'),
];

const updateTaskValidator = [
  body('title')
    .optional()
    .trim()
    .notEmpty().withMessage('Title cannot be empty.')
    .isLength({ max: 200 }).withMessage('Title must not exceed 200 characters.'),

  body('description').optional().trim(),

  body('status')
    .optional()
    .isIn(VALID_STATUSES).withMessage(`Status must be one of: ${VALID_STATUSES.join(', ')}`),

  body('priority')
    .optional()
    .isIn(VALID_PRIORITIES).withMessage(`Priority must be one of: ${VALID_PRIORITIES.join(', ')}`),

  body('due_date')
    .optional({ nullable: true })
    .isISO8601().withMessage('Due date must be a valid ISO 8601 date.')
    .toDate(),

  body('assignee_id')
    .optional({ nullable: true })
    .isUUID().withMessage('Assignee ID must be a valid UUID.'),

  body('tags').optional().isArray().withMessage('Tags must be an array.'),
];

const taskQueryValidator = [
  query('status').optional().isIn(VALID_STATUSES),
  query('priority').optional().isIn(VALID_PRIORITIES),
  query('assignee_id').optional().isUUID(),
  query('team_id').optional().isUUID(),
  query('search').optional().trim(),
  query('sort_by').optional().isIn(VALID_SORT_FIELDS),
  query('order').optional().isIn(['ASC', 'DESC']),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('due_before').optional().isISO8601().toDate(),
  query('due_after').optional().isISO8601().toDate(),
  query('tags').optional(),
];

module.exports = { createTaskValidator, updateTaskValidator, taskQueryValidator };

'use strict';

const { body } = require('express-validator');

const createCommentValidator = [
  body('content')
    .trim()
    .notEmpty().withMessage('Comment content is required.')
    .isLength({ min: 1, max: 5000 }).withMessage('Comment must be 1–5000 characters.'),

  body('parent_id')
    .optional()
    .isUUID().withMessage('Parent ID must be a valid UUID.'),
];

const updateCommentValidator = [
  body('content')
    .trim()
    .notEmpty().withMessage('Comment content is required.')
    .isLength({ min: 1, max: 5000 }).withMessage('Comment must be 1–5000 characters.'),
];

module.exports = { createCommentValidator, updateCommentValidator };

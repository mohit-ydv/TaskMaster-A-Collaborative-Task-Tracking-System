'use strict';

const express = require('express');
const router = express.Router();
const { getTasks, getTaskById, createTask, updateTask, deleteTask } = require('../controllers/taskController');
const { getComments, createComment, updateComment, deleteComment } = require('../controllers/commentController');
const { getAttachments, uploadAttachment, downloadAttachment, deleteAttachment } = require('../controllers/attachmentController');
const { authenticate } = require('../middleware/auth');
const { createTaskValidator, updateTaskValidator, taskQueryValidator } = require('../validators/taskValidators');
const { createCommentValidator, updateCommentValidator } = require('../validators/commentValidators');
const { validate } = require('../middleware/validate');
const upload = require('../middleware/upload');

router.use(authenticate);

// Task CRUD
router.get('/', taskQueryValidator, validate, getTasks);
router.get('/:id', getTaskById);
router.post('/', createTaskValidator, validate, createTask);
router.put('/:id', updateTaskValidator, validate, updateTask);
router.delete('/:id', deleteTask);

// Comments (nested under tasks)
router.get('/:taskId/comments', getComments);
router.post('/:taskId/comments', createCommentValidator, validate, createComment);
router.put('/:taskId/comments/:commentId', updateCommentValidator, validate, updateComment);
router.delete('/:taskId/comments/:commentId', deleteComment);

// Attachments (nested under tasks)
router.get('/:taskId/attachments', getAttachments);
router.post('/:taskId/attachments', upload.single('file'), uploadAttachment);
router.get('/:taskId/attachments/:attachmentId/download', downloadAttachment);
router.delete('/:taskId/attachments/:attachmentId', deleteAttachment);

module.exports = router;

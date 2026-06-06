'use strict';

const path = require('path');
const fs = require('fs');
const { Attachment, Task, TeamMember } = require('../models');
const { createError } = require('../utils/helpers');

// Helper: verify task access
const verifyTaskAccess = async (taskId, userId, userRole) => {
  const task = await Task.findByPk(taskId);
  if (!task) throw createError('Task not found.', 404);

  const hasDirectAccess = task.creator_id === userId || task.assignee_id === userId || userRole === 'admin';
  if (!hasDirectAccess && task.team_id) {
    const member = await TeamMember.findOne({ where: { team_id: task.team_id, user_id: userId } });
    if (!member) throw createError('Access denied.', 403);
  } else if (!hasDirectAccess) {
    throw createError('Access denied.', 403);
  }
  return task;
};

/**
 * GET /api/tasks/:taskId/attachments
 */
const getAttachments = async (req, res, next) => {
  try {
    await verifyTaskAccess(req.params.taskId, req.user.id, req.user.role);

    const attachments = await Attachment.findAll({
      where: { task_id: req.params.taskId },
      order: [['created_at', 'DESC']],
    });

    res.json({ success: true, data: { attachments } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/tasks/:taskId/attachments
 */
const uploadAttachment = async (req, res, next) => {
  try {
    if (!req.file) throw createError('No file provided.', 400);

    await verifyTaskAccess(req.params.taskId, req.user.id, req.user.role);

    const attachment = await Attachment.create({
      filename: req.file.filename,
      original_name: req.file.originalname,
      mime_type: req.file.mimetype,
      size: req.file.size,
      path: req.file.path,
      task_id: req.params.taskId,
      uploaded_by: req.user.id,
    });

    res.status(201).json({ success: true, message: 'File uploaded.', data: { attachment } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/tasks/:taskId/attachments/:attachmentId/download
 */
const downloadAttachment = async (req, res, next) => {
  try {
    await verifyTaskAccess(req.params.taskId, req.user.id, req.user.role);

    const attachment = await Attachment.findOne({
      where: { id: req.params.attachmentId, task_id: req.params.taskId },
    });
    if (!attachment) throw createError('Attachment not found.', 404);

    const filePath = path.resolve(attachment.path);
    if (!fs.existsSync(filePath)) throw createError('File not found on server.', 404);

    res.download(filePath, attachment.original_name);
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/tasks/:taskId/attachments/:attachmentId
 */
const deleteAttachment = async (req, res, next) => {
  try {
    const attachment = await Attachment.findOne({
      where: { id: req.params.attachmentId, task_id: req.params.taskId },
    });
    if (!attachment) throw createError('Attachment not found.', 404);

    if (attachment.uploaded_by !== req.user.id && req.user.role !== 'admin') {
      throw createError('Access denied.', 403);
    }

    // Remove file from disk
    const filePath = path.resolve(attachment.path);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    await attachment.destroy();
    res.json({ success: true, message: 'Attachment deleted.' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAttachments, uploadAttachment, downloadAttachment, deleteAttachment };

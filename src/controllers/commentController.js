'use strict';

const { Comment, Task, User, TeamMember } = require('../models');
const { createError } = require('../utils/helpers');
const { sendNotification } = require('../utils/notificationService');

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
 * GET /api/tasks/:taskId/comments
 */
const getComments = async (req, res, next) => {
  try {
    await verifyTaskAccess(req.params.taskId, req.user.id, req.user.role);

    const comments = await Comment.findAll({
      where: { task_id: req.params.taskId, parent_id: null },
      include: [
        { model: User, as: 'author', attributes: ['id', 'name', 'avatar'] },
        {
          model: Comment,
          as: 'replies',
          include: [{ model: User, as: 'author', attributes: ['id', 'name', 'avatar'] }],
        },
      ],
      order: [['created_at', 'ASC']],
    });

    res.json({ success: true, data: { comments } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/tasks/:taskId/comments
 */
const createComment = async (req, res, next) => {
  try {
    const task = await verifyTaskAccess(req.params.taskId, req.user.id, req.user.role);
    const { content, parent_id } = req.body;

    // Validate parent comment belongs to the same task
    if (parent_id) {
      const parent = await Comment.findByPk(parent_id);
      if (!parent || parent.task_id !== req.params.taskId) {
        throw createError('Parent comment not found.', 404);
      }
    }

    const comment = await Comment.create({
      content,
      task_id: req.params.taskId,
      user_id: req.user.id,
      parent_id: parent_id || null,
    });

    // Notify task creator if commenter is not the creator
    if (task.creator_id !== req.user.id) {
      await sendNotification(req.app.get('io'), {
        user_id: task.creator_id,
        type: 'comment_added',
        title: 'New comment on your task',
        message: `${req.user.name} commented on "${task.title}"`,
        resource_type: 'task',
        resource_id: task.id,
      });
    }

    // Notify assignee if different from commenter and creator
    if (task.assignee_id && task.assignee_id !== req.user.id && task.assignee_id !== task.creator_id) {
      await sendNotification(req.app.get('io'), {
        user_id: task.assignee_id,
        type: 'comment_added',
        title: 'New comment on a task assigned to you',
        message: `${req.user.name} commented on "${task.title}"`,
        resource_type: 'task',
        resource_id: task.id,
      });
    }

    const created = await Comment.findByPk(comment.id, {
      include: [{ model: User, as: 'author', attributes: ['id', 'name', 'avatar'] }],
    });

    res.status(201).json({ success: true, message: 'Comment added.', data: { comment: created } });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/tasks/:taskId/comments/:commentId
 */
const updateComment = async (req, res, next) => {
  try {
    const comment = await Comment.findOne({
      where: { id: req.params.commentId, task_id: req.params.taskId },
    });
    if (!comment) throw createError('Comment not found.', 404);
    if (comment.user_id !== req.user.id) throw createError('Access denied.', 403);

    await comment.update({ content: req.body.content, is_edited: true });

    const updated = await Comment.findByPk(comment.id, {
      include: [{ model: User, as: 'author', attributes: ['id', 'name', 'avatar'] }],
    });

    res.json({ success: true, message: 'Comment updated.', data: { comment: updated } });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/tasks/:taskId/comments/:commentId
 */
const deleteComment = async (req, res, next) => {
  try {
    const comment = await Comment.findOne({
      where: { id: req.params.commentId, task_id: req.params.taskId },
    });
    if (!comment) throw createError('Comment not found.', 404);

    if (comment.user_id !== req.user.id && req.user.role !== 'admin') {
      throw createError('Access denied.', 403);
    }

    await comment.destroy();
    res.json({ success: true, message: 'Comment deleted.' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getComments, createComment, updateComment, deleteComment };

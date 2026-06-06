'use strict';

const { Op } = require('sequelize');
const { Task, User, Team, Comment, Attachment, TeamMember } = require('../models');
const { createError, paginationMeta } = require('../utils/helpers');
const { sendNotification } = require('../utils/notificationService');

/**
 * GET /api/tasks
 * Supports: filtering by status/priority/assignee/team, date range,
 *           full-text search, tag filtering, sorting, and pagination.
 */
const getTasks = async (req, res, next) => {
  try {
    const {
      status, priority, assignee_id, team_id, search,
      sort_by = 'created_at', order = 'DESC',
      page = 1, limit = 20,
      due_before, due_after, tags,
    } = req.query;

    const where = {
      [Op.or]: [
        { creator_id: req.user.id },
        { assignee_id: req.user.id },
      ],
    };

    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (assignee_id) where.assignee_id = assignee_id;
    if (team_id) where.team_id = team_id;

    if (search) {
      where[Op.and] = [
        {
          [Op.or]: [
            { title: { [Op.iLike]: `%${search}%` } },
            { description: { [Op.iLike]: `%${search}%` } },
          ],
        },
      ];
    }

    if (due_before || due_after) {
      where.due_date = {};
      if (due_before) where.due_date[Op.lte] = due_before;
      if (due_after) where.due_date[Op.gte] = due_after;
    }

    if (tags) {
      const tagList = Array.isArray(tags) ? tags : tags.split(',');
      where.tags = { [Op.overlap]: tagList };
    }

    const offset = (page - 1) * limit;

    const { count, rows } = await Task.findAndCountAll({
      where,
      include: [
        { model: User, as: 'creator', attributes: ['id', 'name', 'email', 'avatar'] },
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email', 'avatar'] },
        { model: Team, as: 'team', attributes: ['id', 'name'] },
      ],
      order: [[sort_by, order.toUpperCase()]],
      limit: parseInt(limit),
      offset,
      distinct: true,
    });

    res.json({
      success: true,
      data: { tasks: rows },
      meta: paginationMeta(count, parseInt(page), parseInt(limit)),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/tasks/:id
 */
const getTaskById = async (req, res, next) => {
  try {
    const task = await Task.findByPk(req.params.id, {
      include: [
        { model: User, as: 'creator', attributes: ['id', 'name', 'email', 'avatar'] },
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email', 'avatar'] },
        { model: Team, as: 'team', attributes: ['id', 'name'] },
        {
          model: Comment,
          as: 'comments',
          where: { parent_id: null },
          required: false,
          include: [
            { model: User, as: 'author', attributes: ['id', 'name', 'avatar'] },
            {
              model: Comment,
              as: 'replies',
              include: [{ model: User, as: 'author', attributes: ['id', 'name', 'avatar'] }],
            },
          ],
        },
        {
          model: Attachment,
          as: 'attachments',
          include: [{ model: User, as: 'uploader', attributes: ['id', 'name'] }],
        },
      ],
    });

    if (!task) throw createError('Task not found.', 404);

    // Ensure the requesting user can see this task
    const canView =
      task.creator_id === req.user.id ||
      task.assignee_id === req.user.id ||
      req.user.role === 'admin';

    if (!canView && task.team_id) {
      const member = await TeamMember.findOne({
        where: { team_id: task.team_id, user_id: req.user.id },
      });
      if (!member) throw createError('Access denied.', 403);
    } else if (!canView) {
      throw createError('Access denied.', 403);
    }

    res.json({ success: true, data: { task } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/tasks
 */
const createTask = async (req, res, next) => {
  try {
    const { title, description, status, priority, due_date, assignee_id, team_id, tags } = req.body;

    // Verify team membership if a team is specified
    if (team_id) {
      const member = await TeamMember.findOne({
        where: { team_id, user_id: req.user.id },
      });
      if (!member && req.user.role !== 'admin') {
        throw createError('You are not a member of this team.', 403);
      }
    }

    const task = await Task.create({
      title, description, status, priority, due_date,
      assignee_id, team_id, tags,
      creator_id: req.user.id,
    });

    // Notify assignee
    if (assignee_id && assignee_id !== req.user.id) {
      await sendNotification(req.app.get('io'), {
        user_id: assignee_id,
        type: 'task_assigned',
        title: 'New task assigned to you',
        message: `${req.user.name} assigned you the task: "${title}"`,
        resource_type: 'task',
        resource_id: task.id,
      });
    }

    const created = await Task.findByPk(task.id, {
      include: [
        { model: User, as: 'creator', attributes: ['id', 'name', 'email', 'avatar'] },
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email', 'avatar'] },
        { model: Team, as: 'team', attributes: ['id', 'name'] },
      ],
    });

    res.status(201).json({ success: true, message: 'Task created.', data: { task: created } });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/tasks/:id
 */
const updateTask = async (req, res, next) => {
  try {
    const task = await Task.findByPk(req.params.id);
    if (!task) throw createError('Task not found.', 404);

    const isCreator = task.creator_id === req.user.id;
    const isAssignee = task.assignee_id === req.user.id;
    if (!isCreator && !isAssignee && req.user.role !== 'admin') {
      throw createError('Access denied.', 403);
    }

    const prevAssignee = task.assignee_id;
    await task.update(req.body);

    // Notify new assignee if changed
    const newAssignee = task.assignee_id;
    if (newAssignee && newAssignee !== prevAssignee && newAssignee !== req.user.id) {
      await sendNotification(req.app.get('io'), {
        user_id: newAssignee,
        type: 'task_assigned',
        title: 'Task assigned to you',
        message: `${req.user.name} assigned you the task: "${task.title}"`,
        resource_type: 'task',
        resource_id: task.id,
      });
    }

    // Notify creator of status change
    if (req.body.status && req.body.status !== task.status && task.creator_id !== req.user.id) {
      await sendNotification(req.app.get('io'), {
        user_id: task.creator_id,
        type: 'task_updated',
        title: 'Task status updated',
        message: `"${task.title}" status changed to "${req.body.status}"`,
        resource_type: 'task',
        resource_id: task.id,
      });
    }

    const updated = await Task.findByPk(task.id, {
      include: [
        { model: User, as: 'creator', attributes: ['id', 'name', 'email', 'avatar'] },
        { model: User, as: 'assignee', attributes: ['id', 'name', 'email', 'avatar'] },
        { model: Team, as: 'team', attributes: ['id', 'name'] },
      ],
    });

    res.json({ success: true, message: 'Task updated.', data: { task: updated } });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/tasks/:id
 */
const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findByPk(req.params.id);
    if (!task) throw createError('Task not found.', 404);

    if (task.creator_id !== req.user.id && req.user.role !== 'admin') {
      throw createError('Only the task creator or an admin can delete this task.', 403);
    }

    await task.destroy();
    res.json({ success: true, message: 'Task deleted.' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getTasks, getTaskById, createTask, updateTask, deleteTask };

'use strict';

const { Team, TeamMember, User, Task } = require('../models');
const { createError, paginationMeta } = require('../utils/helpers');
const { sendNotification } = require('../utils/notificationService');

/**
 * GET /api/teams
 */
const getTeams = async (req, res, next) => {
  try {
    const teams = await Team.findAll({
      include: [
        { model: User, as: 'owner', attributes: ['id', 'name', 'email'] },
        {
          model: User,
          as: 'members',
          through: { attributes: ['role', 'joined_at'] },
          attributes: ['id', 'name', 'email', 'avatar'],
          where: { id: req.user.id },
          required: true,
        },
      ],
      where: { is_active: true },
      order: [['created_at', 'DESC']],
    });

    res.json({ success: true, data: { teams } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/teams/:id
 */
const getTeamById = async (req, res, next) => {
  try {
    const team = await Team.findByPk(req.params.id, {
      include: [
        { model: User, as: 'owner', attributes: ['id', 'name', 'email', 'avatar'] },
        {
          model: User,
          as: 'members',
          through: { attributes: ['role', 'joined_at'] },
          attributes: ['id', 'name', 'email', 'avatar'],
        },
      ],
    });

    if (!team || !team.is_active) throw createError('Team not found.', 404);

    // Verify membership
    const isMember = team.members.some((m) => m.id === req.user.id);
    if (!isMember && req.user.role !== 'admin') throw createError('Access denied.', 403);

    res.json({ success: true, data: { team } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/teams
 */
const createTeam = async (req, res, next) => {
  try {
    const { name, description } = req.body;

    const team = await Team.create({ name, description, owner_id: req.user.id });

    // Automatically add creator as owner member
    await TeamMember.create({ team_id: team.id, user_id: req.user.id, role: 'owner' });

    res.status(201).json({ success: true, message: 'Team created.', data: { team } });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/teams/:id
 */
const updateTeam = async (req, res, next) => {
  try {
    const team = await Team.findByPk(req.params.id);
    if (!team || !team.is_active) throw createError('Team not found.', 404);

    const membership = await TeamMember.findOne({
      where: { team_id: team.id, user_id: req.user.id },
    });
    const canEdit =
      membership && ['owner', 'admin'].includes(membership.role) ||
      req.user.role === 'admin';

    if (!canEdit) throw createError('Access denied.', 403);

    await team.update(req.body);
    res.json({ success: true, message: 'Team updated.', data: { team } });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/teams/:id
 */
const deleteTeam = async (req, res, next) => {
  try {
    const team = await Team.findByPk(req.params.id);
    if (!team) throw createError('Team not found.', 404);

    if (team.owner_id !== req.user.id && req.user.role !== 'admin') {
      throw createError('Only the team owner can delete the team.', 403);
    }

    await team.update({ is_active: false }); // Soft delete
    res.json({ success: true, message: 'Team deleted.' });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/teams/:id/members
 */
const addMember = async (req, res, next) => {
  try {
    const team = await Team.findByPk(req.params.id);
    if (!team || !team.is_active) throw createError('Team not found.', 404);

    const membership = await TeamMember.findOne({
      where: { team_id: team.id, user_id: req.user.id },
    });
    const canManage = membership && ['owner', 'admin'].includes(membership.role) || req.user.role === 'admin';
    if (!canManage) throw createError('Access denied.', 403);

    const { user_id, role = 'member' } = req.body;

    const targetUser = await User.findByPk(user_id);
    if (!targetUser) throw createError('User not found.', 404);

    const exists = await TeamMember.findOne({ where: { team_id: team.id, user_id } });
    if (exists) throw createError('User is already a team member.', 409);

    await TeamMember.create({ team_id: team.id, user_id, role });

    await sendNotification(req.app.get('io'), {
      user_id,
      type: 'team_invite',
      title: 'You were added to a team',
      message: `${req.user.name} added you to "${team.name}"`,
      resource_type: 'team',
      resource_id: team.id,
    });

    res.status(201).json({ success: true, message: 'Member added.' });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/teams/:id/members/:userId
 */
const removeMember = async (req, res, next) => {
  try {
    const team = await Team.findByPk(req.params.id);
    if (!team || !team.is_active) throw createError('Team not found.', 404);

    const membership = await TeamMember.findOne({
      where: { team_id: team.id, user_id: req.user.id },
    });
    const canManage = membership && ['owner', 'admin'].includes(membership.role) || req.user.role === 'admin';
    const isSelf = req.params.userId === req.user.id;

    if (!canManage && !isSelf) throw createError('Access denied.', 403);

    const targetMembership = await TeamMember.findOne({
      where: { team_id: team.id, user_id: req.params.userId },
    });
    if (!targetMembership) throw createError('Member not found.', 404);
    if (targetMembership.role === 'owner') throw createError('Cannot remove the team owner.', 400);

    await targetMembership.destroy();
    res.json({ success: true, message: 'Member removed.' });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/teams/:id/tasks
 */
const getTeamTasks = async (req, res, next) => {
  try {
    const team = await Team.findByPk(req.params.id);
    if (!team || !team.is_active) throw createError('Team not found.', 404);

    const member = await TeamMember.findOne({
      where: { team_id: team.id, user_id: req.user.id },
    });
    if (!member && req.user.role !== 'admin') throw createError('Access denied.', 403);

    const tasks = await Task.findAll({
      where: { team_id: team.id },
      include: [
        { model: User, as: 'creator', attributes: ['id', 'name', 'avatar'] },
        { model: User, as: 'assignee', attributes: ['id', 'name', 'avatar'] },
      ],
      order: [['created_at', 'DESC']],
    });

    res.json({ success: true, data: { tasks } });
  } catch (err) {
    next(err);
  }
};

module.exports = { getTeams, getTeamById, createTeam, updateTeam, deleteTeam, addMember, removeMember, getTeamTasks };

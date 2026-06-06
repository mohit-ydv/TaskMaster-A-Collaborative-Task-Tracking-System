'use strict';

const User = require('./User');
const Team = require('./Team');
const TeamMember = require('./TeamMember');
const Task = require('./Task');
const Comment = require('./Comment');
const Attachment = require('./Attachment');
const Notification = require('./Notification');

// ─── User ↔ Team (ownership) ────────────────────────────────────────────────
User.hasMany(Team, { foreignKey: 'owner_id', as: 'ownedTeams' });
Team.belongsTo(User, { foreignKey: 'owner_id', as: 'owner' });

// ─── User ↔ Team (many-to-many via TeamMember) ──────────────────────────────
User.belongsToMany(Team, {
  through: TeamMember,
  foreignKey: 'user_id',
  otherKey: 'team_id',
  as: 'teams',
});
Team.belongsToMany(User, {
  through: TeamMember,
  foreignKey: 'team_id',
  otherKey: 'user_id',
  as: 'members',
});

TeamMember.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
TeamMember.belongsTo(Team, { foreignKey: 'team_id', as: 'team' });

// ─── Task relationships ──────────────────────────────────────────────────────
User.hasMany(Task, { foreignKey: 'creator_id', as: 'createdTasks' });
Task.belongsTo(User, { foreignKey: 'creator_id', as: 'creator' });

User.hasMany(Task, { foreignKey: 'assignee_id', as: 'assignedTasks' });
Task.belongsTo(User, { foreignKey: 'assignee_id', as: 'assignee' });

Team.hasMany(Task, { foreignKey: 'team_id', as: 'tasks' });
Task.belongsTo(Team, { foreignKey: 'team_id', as: 'team' });

// ─── Comment relationships ───────────────────────────────────────────────────
Task.hasMany(Comment, { foreignKey: 'task_id', as: 'comments', onDelete: 'CASCADE' });
Comment.belongsTo(Task, { foreignKey: 'task_id', as: 'task' });

User.hasMany(Comment, { foreignKey: 'user_id', as: 'comments' });
Comment.belongsTo(User, { foreignKey: 'user_id', as: 'author' });

// Threaded comments (self-referential)
Comment.hasMany(Comment, { foreignKey: 'parent_id', as: 'replies' });
Comment.belongsTo(Comment, { foreignKey: 'parent_id', as: 'parent' });

// ─── Attachment relationships ────────────────────────────────────────────────
Task.hasMany(Attachment, { foreignKey: 'task_id', as: 'attachments', onDelete: 'CASCADE' });
Attachment.belongsTo(Task, { foreignKey: 'task_id', as: 'task' });

User.hasMany(Attachment, { foreignKey: 'uploaded_by', as: 'uploads' });
Attachment.belongsTo(User, { foreignKey: 'uploaded_by', as: 'uploader' });

// ─── Notification relationships ──────────────────────────────────────────────
User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications' });
Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = { User, Team, TeamMember, Task, Comment, Attachment, Notification };

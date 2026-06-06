'use strict';

const { User } = require('../models');
const { generateToken, createError } = require('../utils/helpers');
const { Op } = require('sequelize');

/**
 * POST /api/auth/register
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    const existing = await User.findOne({ where: { email } });
    if (existing) throw createError('Email already in use.', 409);

    const user = await User.create({ name, email, password });
    const token = generateToken(user);

    res.status(201).json({
      success: true,
      message: 'Registration successful.',
      data: { user, token },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/login
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ where: { email } });
    if (!user || !user.is_active) throw createError('Invalid credentials.', 401);

    const valid = await user.comparePassword(password);
    if (!valid) throw createError('Invalid credentials.', 401);

    const token = generateToken(user);

    res.json({
      success: true,
      message: 'Login successful.',
      data: { user, token },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/auth/me
 */
const getMe = async (req, res, next) => {
  try {
    res.json({ success: true, data: { user: req.user } });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/auth/me
 */
const updateProfile = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    // Check email uniqueness if being changed
    if (email && email !== req.user.email) {
      const exists = await User.findOne({ where: { email, id: { [Op.ne]: req.user.id } } });
      if (exists) throw createError('Email already in use.', 409);
    }

    const updates = {};
    if (name) updates.name = name;
    if (email) updates.email = email;
    if (password) updates.password = password;
    if (req.file) updates.avatar = req.file.filename;

    await req.user.update(updates);
    // Re-fetch to get fresh data (password hash changed, etc.)
    const updated = await User.findByPk(req.user.id);

    res.json({ success: true, message: 'Profile updated.', data: { user: updated } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/auth/users  (admin: list all users)
 */
const listUsers = async (req, res, next) => {
  try {
    const users = await User.findAll({
      attributes: { exclude: ['password'] },
      order: [['created_at', 'DESC']],
    });
    res.json({ success: true, data: { users } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/auth/users/:id
 */
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: { exclude: ['password'] },
    });
    if (!user) throw createError('User not found.', 404);
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, getMe, updateProfile, listUsers, getUserById };

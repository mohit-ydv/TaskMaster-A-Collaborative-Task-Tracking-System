'use strict';

const express = require('express');
const router = express.Router();
const { register, login, getMe, updateProfile, listUsers, getUserById } = require('../controllers/authController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { registerValidator, loginValidator, updateProfileValidator } = require('../validators/authValidators');
const { validate } = require('../middleware/validate');
const upload = require('../middleware/upload');

// Public
router.post('/register', registerValidator, validate, register);
router.post('/login', loginValidator, validate, login);

// Protected
router.get('/me', authenticate, getMe);
router.put('/me', authenticate, upload.single('avatar'), updateProfileValidator, validate, updateProfile);

// Admin only
router.get('/users', authenticate, requireAdmin, listUsers);
router.get('/users/:id', authenticate, getUserById);

module.exports = router;

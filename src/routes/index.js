'use strict';

const express = require('express');
const router = express.Router();

router.use('/auth', require('./authRoutes'));
router.use('/tasks', require('./taskRoutes'));
router.use('/teams', require('./teamRoutes'));
router.use('/notifications', require('./notificationRoutes'));

// Health-check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
  });
});

module.exports = router;

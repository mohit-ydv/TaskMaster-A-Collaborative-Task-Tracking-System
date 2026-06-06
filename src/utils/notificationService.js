'use strict';

const { Notification } = require('../models');

/**
 * Creates a notification record and emits it via Socket.IO if available.
 *
 * @param {object} io        - Socket.IO server instance (may be null in tests)
 * @param {object} data      - { user_id, type, title, message, resource_type, resource_id }
 */
const sendNotification = async (io, data) => {
  try {
    const notification = await Notification.create(data);

    // Push real-time event to the target user's personal room
    if (io) {
      io.to(`user:${data.user_id}`).emit('notification', {
        id: notification.id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        resource_type: notification.resource_type,
        resource_id: notification.resource_id,
        created_at: notification.created_at,
      });
    }

    return notification;
  } catch (err) {
    console.error('[Notification] Failed to create notification:', err.message);
  }
};

module.exports = { sendNotification };

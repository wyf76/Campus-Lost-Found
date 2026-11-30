import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

const POLL_INTERVAL_MS = 5000;

export function useMessageNotifications(userId, onSessionExpired) {
  const [inbox, setInbox] = useState(null);
  const visibleMessageIds = useRef(new Set());
  const setVisibleMessages = useCallback(messages => {
    visibleMessageIds.current = new Set(messages.map(message => message.id));
  }, []);

  useEffect(() => {
    if (!userId) {
      setInbox(null);
      return;
    }
    const controller = new AbortController();
    const options = { signal: controller.signal };
    let inFlight = false;

    async function refresh() {
      if (document.hidden || inFlight) return;
      inFlight = true;
      try {
        const { notifications } = await api('/api/notifications/', options);
        if (controller.signal.aborted) return;
        const viewed = document.hidden ? [] : notifications.filter(
          notification => visibleMessageIds.current.has(notification.message_id)
        );
        const results = await Promise.allSettled(viewed.map(
          notification => api('/api/notifications/' + notification.id + '/read/', { ...options, method: 'POST' })
        ));
        if (controller.signal.aborted) return;
        if (results.some(result => result.status === 'rejected' && result.reason.status === 401)) {
          onSessionExpired();
          return;
        }
        const readIds = new Set(viewed.filter((_, index) => results[index].status === 'fulfilled')
          .map(notification => notification.id));
        setInbox({ userId, notifications: notifications.filter(notification => !readIds.has(notification.id)) });
      } catch (error) {
        if (!controller.signal.aborted && error.status === 401) onSessionExpired();
      } finally {
        inFlight = false;
      }
    }

    refresh();
    const timer = window.setInterval(refresh, POLL_INTERVAL_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [userId, onSessionExpired]);

  return { notifications: inbox && inbox.userId === userId ? inbox.notifications : [], setVisibleMessages };
}

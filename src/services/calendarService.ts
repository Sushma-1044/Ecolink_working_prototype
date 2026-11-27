import { getCalendarAccessToken } from '../lib/firebase';
import type { CalendarEventItem } from '../types/ecolink';

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

export async function listEcoLinkCalendarEvents(): Promise<CalendarEventItem[]> {
  const token = getCalendarAccessToken();
  if (!token) {
    return [];
  }

  const params = new URLSearchParams({
    q: 'EcoLink',
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '10',
    timeMin: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
  });

  const res = await fetch(`${CALENDAR_API_BASE}?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Calendar fetch failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      location?: string;
      description?: string;
      htmlLink?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  };

  return (data.items ?? []).map((item) => ({
    id: item.id,
    summary: item.summary || 'EcoLink Pickup',
    location: item.location,
    description: item.description,
    startIso: item.start?.dateTime || item.start?.date || '',
    endIso: item.end?.dateTime || item.end?.date || '',
    htmlLink: item.htmlLink,
  }));
}

export async function createEcoLinkCalendarEvent(params: {
  summary: string;
  location: string;
  description: string;
  startIso: string;
  endIso: string;
}): Promise<CalendarEventItem> {
  const token = getCalendarAccessToken();
  if (!token) {
    throw new Error('Google Calendar is not connected. Please connect your calendar first.');
  }

  const res = await fetch(CALENDAR_API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: params.summary,
      location: params.location,
      description: params.description,
      start: {
        dateTime: params.startIso,
        timeZone: 'Asia/Kolkata',
      },
      end: {
        dateTime: params.endIso,
        timeZone: 'Asia/Kolkata',
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Could not create calendar event (${res.status}): ${text}`);
  }

  const created = (await res.json()) as {
    id: string;
    summary?: string;
    location?: string;
    description?: string;
    htmlLink?: string;
    start?: { dateTime?: string };
    end?: { dateTime?: string };
  };

  return {
    id: created.id,
    summary: created.summary || params.summary,
    location: created.location,
    description: created.description,
    startIso: created.start?.dateTime || params.startIso,
    endIso: created.end?.dateTime || params.endIso,
    htmlLink: created.htmlLink,
  };
}

export async function deleteEcoLinkCalendarEvent(eventId: string): Promise<void> {
  const token = getCalendarAccessToken();
  if (!token) {
    throw new Error('Google Calendar is not connected.');
  }

  const res = await fetch(`${CALENDAR_API_BASE}/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok && res.status !== 404) {
    const text = await res.text();
    throw new Error(`Could not delete calendar event (${res.status}): ${text}`);
  }
}

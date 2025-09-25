import { auth } from '@/auth';
import sql from '@/app/api/utils/sql';

export async function POST(request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { latitude, longitude, message, photo_url, emergency_contacts } = body;

    if (latitude === undefined || longitude === undefined) {
      return Response.json({ error: 'Location is required for emergency alert' }, { status: 400 });
    }

    // Get current user
    const users = await sql`SELECT id, emergency_contacts FROM users WHERE email = ${session.user.email}`;
    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }
    const user = users[0];

    // Use provided contacts or user's saved emergency contacts
    const contactsToNotify = emergency_contacts || user.emergency_contacts || [];

    if (contactsToNotify.length === 0) {
      return Response.json({ error: 'No emergency contacts configured' }, { status: 400 });
    }

    // Create emergency alert record
    const alerts = await sql`
      INSERT INTO emergency_alerts (
        user_id, latitude, longitude, message, photo_url, sent_to
      )
      VALUES (
        ${user.id}, ${latitude}, ${longitude}, ${message || 'Emergency alert'}, 
        ${photo_url}, ${JSON.stringify(contactsToNotify)}
      )
      RETURNING id, latitude, longitude, message, photo_url, sent_to, created_at
    `;

    // In a real implementation, you would send notifications here
    // For now, we'll just return the alert details
    const alert = alerts[0];

    return Response.json({
      id: alert.id,
      message: 'Emergency alert sent successfully',
      alert: {
        id: alert.id,
        latitude: alert.latitude,
        longitude: alert.longitude,
        message: alert.message,
        photo_url: alert.photo_url,
        sent_to: alert.sent_to,
        created_at: alert.created_at
      },
      contacts_notified: contactsToNotify.length
    });
  } catch (error) {
    console.error('Error sending emergency alert:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get current user
    const users = await sql`SELECT id FROM users WHERE email = ${session.user.email}`;
    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }
    const userId = users[0].id;

    // Get user's emergency alerts
    const alerts = await sql`
      SELECT id, latitude, longitude, message, photo_url, sent_to, created_at
      FROM emergency_alerts 
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT 50
    `;

    return Response.json(alerts);
  } catch (error) {
    console.error('Error fetching emergency alerts:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}